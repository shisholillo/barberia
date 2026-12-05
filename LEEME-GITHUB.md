# Club Norte · Barbería Norte

Exportación del código de la versión 6 de Sites. Revisión a557508a76d9672e5a191b383dd9506a291c0655.

## Subir la carpeta a GitHub
Descomprime el ZIP. Abre una terminal en la carpeta club-norte, donde está package.json. Crea un repositorio vacío en GitHub. Sustituye TU_USUARIO y TU_REPO en el comando del remoto.

```sh
git init -b main
git add .
git commit -m "Importar Club Norte"
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git push -u origin main
```

## Ejecutar una copia local
Usa Node.js 22.13 o superior. En la raíz crea un archivo local .dev.vars con STAFF_PIN (clave del mostrador) y CLUB_IDENTITY_KEY (secreto estable para identificar tarjetas y firmar sesiones). Genera valores propios para esta copia. El .gitignore ya excluye ese archivo. Para probar avisos push, configura también PUSH_PRIVATE (clave privada EC P-256 en JSON JWK) y PUSH_PUBLIC (clave pública sin comprimir en Base64 URL). Conserva CLUB_IDENTITY_KEY al reutilizar una base existente.

Instala las dependencias y compila:

```sh
npm ci
npm run build
```

Aplica las migraciones una vez a la base local, en este orden:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_deep_scarlet_spider.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_hard_zodiak.sql
npm run dev
```

Abre la dirección que imprime el servidor. La ruta / corresponde al cliente, /barbero al personal y /mostrador.html al cartel de inscripción.

## Publicar en otro dominio
GitHub aloja el repositorio. La aplicación usa un Worker y la base D1 enlazada como DB. GitHub Pages por sí solo no ejecuta la API. Para un despliegue independiente configura esos recursos y los secretos del entorno. El archivo .openai/hosting.json identifica el proyecto original de Sites. El QR impreso en public/qr-mostrador.svg apunta a la dirección original y debe regenerarse si cambias el dominio.

La tarea diaria de recordatorios está configurada en Sites, fuera del repositorio. Si migras de proveedor, configura una tarea equivalente y protege el acceso de servicio al procesamiento de recordatorios. Los registros de clientes, saldos, suscripciones y secretos de producción están fuera de este ZIP. Las migraciones crean la estructura para una base nueva.
