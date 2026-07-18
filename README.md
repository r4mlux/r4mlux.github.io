# r4mlux.github.io

> Portafolio personal de Félix Guerrero — Ingeniero Informático especializado en desarrollo web, ciberseguridad y soporte TI.

[Ver sitio en vivo](https://r4mlux.github.io)

## Sobre el proyecto

Sitio web personal construido con [Jekyll](https://jekyllrb.com/) y alojado en [GitHub Pages](https://pages.github.com/). Basado en el tema [Neumorphism](https://github.com/longpdo/neumorphism) de longpdo, adaptado y personalizado con información profesional, experiencia y habilidades.

### Características

- Diseño responsive mobile-first con estilo Neumorphism
- Página de inicio con animación de partículas y efecto de escritura
- Secciones: Sobre mí, Aptitudes, Educación y experiencia, Proyectos, Contacto
- Integración con la API de GitHub para mostrar repositorios públicos
- Build pipeline con Gulp (compilación de SCSS, minificación de JS/CSS, BrowserSync)

### Stack técnico

- **Jekyll** — Generador de sitios estáticos
- **Gulp** — Automatización de tareas (SCSS, JS, CSS minificación)
- **Sass** — Preprocesador CSS
- **GitHub Pages** — Hosting

## Empezando

### Prerrequisitos

- [Node.js](https://nodejs.org/)
- [Ruby](https://www.ruby-lang.org/) + [Jekyll](https://jekyllrb.com/)
- [Bundler](https://bundler.io/)

```sh
gem install bundler jekyll
```

### Instalación

```sh
git clone https://github.com/r4mlux/r4mlux.github.io.git
cd r4mlux.github.io
npm install
bundle install
```

### Uso

**Entorno de desarrollo** (servidor local en `http://localhost:4000` con live reload):

```sh
npm run dev
```

**Build de producción:**

```sh
npm run prod
```

## Personalización

Edita `_config.yml` para modificar:

- Información personal (nombre, email, redes sociales)
- Textos de cada sección (Sobre mí, Contacto)
- Configuración de proyectos de GitHub
- Google Analytics

Edita los archivos en `_data/` para actualizar:

- `timeline.yml` — Educación y experiencia
- `skills-languages.yml` — Lenguajes de programación
- `skills-frameworks.yml` — Frameworks
- `skills-tools.yml` — Herramientas
- `projects.yml` — Proyectos manuales

## Licencia

MIT — Ver [LICENSE](LICENSE) para más detalles.

## Agradecimientos

- [Neumorphism](https://github.com/longpdo/neumorphism) por longpdo — Tema base
- [Font Awesome](https://fontawesome.com/)
- [Normalize.css](https://necolas.github.io/normalize.css/)
- [particles.js](https://vincentgarreau.com/particles.js/)
