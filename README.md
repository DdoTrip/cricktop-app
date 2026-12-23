# CrickTop

**Una red social de vídeo para aficionados al críquet.** Vídeos cortos, comentarios, perfiles y mensajes en una app para iPhone y Android.

**Publicada en [App Store](https://apps.apple.com/es/app/cricktop/id6774305487) y [Google Play](https://play.google.com/store/apps/details?id=com.ddotrip.cricktop).**

<p align="center">
  <img src="capturas/feed.jpg" width="160" alt="Feed de vídeos">
  <img src="capturas/comentarios.jpg" width="160" alt="Comentarios">
  <img src="capturas/perfil.jpg" width="160" alt="Perfil">
  <img src="capturas/mensajes.jpg" width="160" alt="Mensajes">
  <img src="capturas/actividad.jpg" width="160" alt="Actividad">
</p>

_Capturas con datos inventados._

**La web**

<p align="center">
  <a href="https://cricktop.com"><img src="capturas/web.jpg" width="560" alt="Web de CrickTop"></a>
</p>

## Mi papel

Me encargué de todo el proyecto, entre noviembre de 2025 y julio de 2026: la app móvil, el servidor en Supabase y [la web](https://cricktop.com), que presenta la app y reúne la ayuda, la privacidad y el borrado de cuentas.

## Qué puede hacer una persona

- **Ver vídeos** en un feed a pantalla completa, con "Following", "For you" y "Favorites".
- **Crear:** grabar con la cámara y publicar.
- **Participar:** comentar, dar me gusta, guardar y seguir a otras personas.
- **Hablar:** mensajes directos y un centro de actividad.
- **Entrar** con correo, Google o Apple, o mirar como invitado.
- **Denunciar contenido**, que llega a un panel de moderación.

## Retos y cómo los resolví

**Que solo suene el vídeo que estás viendo.** El reproductor sabe si su vídeo es el activo, si la pantalla está delante y si la app está abierta. Si algo falla, se para y se libera la memoria. Está en [`VideoPlayer.tsx`](app/components/video/VideoPlayer.tsx).

**Un feed fácil de mantener.** Separé la lógica de la pantalla. [`useFeed.ts`](app/hooks/useFeed.ts) decide qué vídeo está activo y retira al momento los que se han moderado.

**Que un vídeo siempre tenga algo que reproducir.** Se procesan con Mux y, si aún no están listos, la app usa el archivo original. Está en [`usePosts.ts`](app/hooks/usePosts.ts).

## Tecnologías

| Parte | Herramientas |
| --- | --- |
| App | React Native, Expo, Expo Router, TypeScript |
| Vídeo | Expo AV, Expo Camera, Mux |
| Servidor | Supabase: cuentas, base de datos y archivos |

## Por dónde empezar a leer

- [`app/app`](app/app): las pantallas.
- [`app/components`](app/components): feed, vídeo, comentarios y denuncias.
- [`app/hooks`](app/hooks): la lógica separada de las pantallas.
- [`app/theme/tokens.ts`](app/theme/tokens.ts): colores y medidas del diseño.

## Sobre este repositorio

Es una muestra de mi trabajo para mi portafolio. El código pertenece a la empresa y se publica con su permiso, solo para consulta: no se puede copiar ni reutilizar. He quitado las claves, los datos reales y los recursos de marca, así que el proyecto se puede leer, pero no ejecutar tal cual. Tampoco se incluye el código del servidor ni el de la web.

**Contacto:** Sergio Carlos, en [LinkedIn](https://www.linkedin.com/in/sergio-carlos-dev)
