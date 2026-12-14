import { mkdir, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export async function localBindings(stateDirectory, migrationsDirectory) {
  await mkdir(stateDirectory, {recursive: true});
  const records = new DatabaseSync(join(stateDirectory, "carnet.sqlite"), {enableForeignKeyConstraints: true});
  const objects = new DatabaseSync(join(stateDirectory, "medias.sqlite"));
  try {
    await migrate(records, migrationsDirectory);
    objects.exec(`
      CREATE TABLE IF NOT EXISTS objects (
        key TEXT PRIMARY KEY NOT NULL,
        data BLOB NOT NULL,
        metadata TEXT NOT NULL
      )
    `);
  } catch (error) {
    records.close();
    objects.close();
    throw error;
  }
  return {
    DB: d1(records),
    BUCKET: bucket(objects),
    close() {
      records.close();
      objects.close();
    },
  };
}

async function migrate(database, directory) {
  database.exec("CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY NOT NULL)");
  const files = (await readdir(directory)).filter(filename => filename.endsWith(".sql")).sort();
  const applied = database.prepare("SELECT name FROM local_migrations WHERE name = ?");
  const record = database.prepare("INSERT INTO local_migrations (name) VALUES (?)");
  for (const filename of files) {
    if (applied.get(filename)) continue;
    const sql = await readFile(join(directory, filename), "utf8");
    transaction(database, () => {
      database.exec(sql);
      record.run(filename);
    });
  }
}

function transaction(database, operation) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function d1(database) {
  const execute = Symbol("execute");
  return {
    prepare(sql) {
      const statement = database.prepare(sql);
      function bind(values) {
        return {
          bind: (...arguments_) => bind(arguments_),
          async first(column) {
            const result = statement.get(...values);
            return result === undefined ? null : column ? result[column] : result;
          },
          async all() {
            return {success: true, results: statement.all(...values), meta: {}};
          },
          async run() {
            return this[execute]();
          },
          [execute]() {
            if (statement.columns().length) {
              return {success: true, results: statement.all(...values), meta: {}};
            }
            const {changes, lastInsertRowid} = statement.run(...values);
            return {success: true, results: [], meta: {changes, last_row_id: lastInsertRowid}};
          },
        };
      }
      return bind([]);
    },
    async batch(statements) {
      return transaction(database, () => statements.map(statement => statement[execute]()));
    },
  };
}

function bucket(database) {
  const store = database.prepare("INSERT OR REPLACE INTO objects (key, data, metadata) VALUES (?, ?, ?)");
  const read = database.prepare("SELECT data, metadata FROM objects WHERE key = ?");
  const meta = database.prepare("SELECT length(data) AS size, metadata FROM objects WHERE key = ?");
  const remove = database.prepare("DELETE FROM objects WHERE key = ?");

  function details(key, size, metadata) {
    const {httpMetadata = {}, customMetadata = {}} = JSON.parse(metadata);
    return {
      key, size, httpMetadata, customMetadata,
      writeHttpMetadata(headers) {
        const names = {
          contentType: "Content-Type",
          contentLanguage: "Content-Language",
          contentDisposition: "Content-Disposition",
          contentEncoding: "Content-Encoding",
          cacheControl: "Cache-Control",
          cacheExpiry: "Expires",
        };
        for (const [property, name] of Object.entries(names)) {
          if (httpMetadata[property]) headers.set(name, httpMetadata[property]);
        }
      },
    };
  }

  return {
    async put(key, value, options = {}) {
      const data = new Uint8Array(await new Response(value).arrayBuffer());
      const metadata = JSON.stringify(options);
      store.run(key, data, metadata);
      return details(key, data.byteLength, metadata);
    },
    async get(key) {
      const row = read.get(key);
      if (!row) return null;
      const response = new Response(row.data);
      return {
        ...details(key, row.data.byteLength, row.metadata),
        body: response.body,
        arrayBuffer: () => response.arrayBuffer(),
        text: () => response.text(),
      };
    },
    async head(key) {
      const row = meta.get(key);
      return row ? details(key, row.size, row.metadata) : null;
    },
    async delete(keys) {
      transaction(database, () => {
        for (const key of [keys].flat()) remove.run(key);
      });
    },
  };
}
