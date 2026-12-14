# Deamlow Sites

Código del sitio publicado en **https://sites.deamlow.com**: una landing comercial para un servicio de diseño web dirigido a pymes.

## Qué incluye

- **Sitio estático** en HTML, CSS y JavaScript sin dependencias. Tiene imágenes responsivas en WebP y JPG con `srcset`.
- **Formulario de contacto seguro** ([contact.php](contact.php)):
  - solo acepta POST desde el propio dominio;
  - limpia los campos para evitar la inyección de cabeceras de correo;
  - usa un campo trampa (honeypot) contra bots;
  - limita los envíos por IP (guarda un hash, no la IP en claro);
  - no guarda los mensajes, solo los reenvía por correo.
- **Envío por SMTP autenticado** (TLS, AUTH LOGIN) para que las respuestas no lleguen a spam. Si falla, usa `mail()`. La cuenta se lee de `_privado/smtp.php`, que no está en el repositorio (ver [smtp.example.php](_privado/smtp.example.php)).
- **Política CSP estricta** en producción (`style-src`/`script-src 'self'`): todo el CSS y el JS está en archivos, sin estilos ni scripts en línea.
- **SEO técnico**: `robots.txt`, `sitemap.xml`, páginas de gracias y de error con `noindex`, y una página 404 propia.
- **Accesibilidad**: HTML semántico, textos alternativos y animaciones que respetan `prefers-reduced-motion`.

## Estructura

```
index.html            Portada
css/                  Estilos (marca, propuesta, animación del titular)
js/propuesta.js       Interacciones de la portada
contact.php           Receptor del formulario
gracias/, error-contacto/, privacidad/, 404.html
_privado/             Configuración SMTP (bloqueada por .htaccess, fuera de git)
docs/                 Diagrama de stack en PNG (tema claro y oscuro)
```

## Despliegue

Hosting compartido con PHP 8.1 o superior: se suben los archivos a la raíz del dominio. Después se crea `_privado/smtp.php` a partir del ejemplo.

## Diagrama de stack: Next.js + Hono

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/arquitectura-stack-dark.png">
  <img alt="Diagrama de arquitectura: el usuario entra por HTTPS a Next.js, que llama a la API en Hono; Hono consulta Postgres en Neon a través de Drizzle. Next.js y Hono se ejecutan en Vercel. Clerk gestiona el login y la sesión, Stripe el checkout y los webhooks, y GitHub Actions despliega en Vercel y aplica las migraciones con drizzle-kit." src="docs/arquitectura-stack.png">
</picture>

| Capa | Servicio |
| --- | --- |
| Frontend | Next.js en Vercel |
| API | Hono en Vercel (rutas `/api/*`) |
| Base de datos | Postgres en Neon, con Drizzle ORM |
| Autenticación | Clerk |
| Pagos | Stripe (checkout y webhooks) |
| CI/CD | GitHub Actions: tests, migraciones con `drizzle-kit` y despliegue en Vercel |

---

Hecho por Deamlow · info@deamlow.com
