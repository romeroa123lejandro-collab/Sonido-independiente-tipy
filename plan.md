# Sonido independiente Tipy — primera etapa

## Objetivo

Crear una aplicación móvil Android independiente, accesible y preparada para HONOR X7d/MagicOS. La primera etapa ofrece un interruptor de separación, lectura de estado, preferencias locales de aplicaciones y acceso a los ajustes de salida de audio del sistema.

## Decisiones de implementación

- Mantener el starter fijo Expo Router, React Native y TypeScript.
- Diseñar una sola pantalla de control optimizada para uso con una mano y lector de pantalla.
- Persistir el estado del interruptor y las aplicaciones preferidas con AsyncStorage.
- Mostrar claramente que esta etapa prepara la configuración y la interfaz; el enrutamiento real por aplicación requiere un módulo nativo Android y depende de MagicOS.
- Usar `expo-intent-launcher` en Android para abrir los ajustes de Bluetooth; usar un fallback seguro en Web/iOS.
- No prometer separación individual de WhatsApp y una aplicación musical hasta realizar una prueba en el HONOR X7d.

## Diseño

### Opciones consideradas

- **Panel técnico oscuro** (0.62): tarjetas de estado, acento cian y naranja, lectura rápida y controles grandes.
- **Ajustes HONOR minimalistas** (0.24): fondo claro, filas densas y apariencia de configuración del sistema.
- **Tarjeta de audio nocturna** (0.14): alto contraste, gran indicador central y controles flotantes.

### Estilo elegido: Panel técnico oscuro

- **Design Movement:** panel de control móvil inspirado en interfaces de audio, con profundidad discreta y acentos de señal.
- **Core Principles:** legibilidad inmediata, estados explícitos, acciones grandes y limitaciones honestas.
- **Color Philosophy:** fondo azul grafito para reducir el brillo; cian para acción principal; verde para activo; ámbar para advertencias.
- **Layout Paradigm:** flujo vertical de una mano: estado arriba, acción principal al centro, preferencias debajo y ayuda al final.
- **Signature Elements:** indicador circular de estado, chips de conexión y barras laterales de color en las tarjetas.
- **Interaction Philosophy:** cada control anuncia su estado con texto, color y accesibilidad; no depende solo del color.
- **Animation:** cambios breves de opacidad y escala al pulsar; sin movimiento continuo que distraiga al lector de pantalla.
- **Typography System:** jerarquía nativa del sistema; título de 28 px, estados de 18 px y texto auxiliar de 14–15 px.
- **Brand Essence:** control de audio claro para personas que necesitan saber exactamente dónde se reproduce la voz.
- **Brand Voice:** directa y honesta. Ejemplos: “La separación está preparada” y “El control por aplicación depende de Android”.
- **Wordmark / mark:** icono cuadrado con onda sonora cian y punto naranja sobre fondo grafito.
- **Signature Brand Color:** cian `#56D6E8`.

## Estructura

- `app/(tabs)/index.tsx`: pantalla principal y estado local.
- `app/(tabs)/_layout.tsx`: título de la pestaña y navegación.
- `assets/images/*`: identidad visual de la aplicación.
- `app.config.ts`: nombre, iconos y apertura de ajustes Android.
- `TODO.md`: criterios de entrega y pendientes de la siguiente etapa.

## Fuera de alcance en esta etapa

- Cambiar la salida de audio de otras aplicaciones de manera garantizada.
- Enumerar automáticamente todos los paquetes instalados sin módulo nativo.
- Mantener Spotify por Bluetooth y WhatsApp por altavoz en todos los HONOR X7d.
- Generar aún un APK final firmado; la fuente debe validarse primero y el APK se construirá desde el Dashboard/Expo según la configuración del proyecto.
