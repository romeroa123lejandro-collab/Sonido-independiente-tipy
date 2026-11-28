# Sonido independiente Tipy — resultados

## Primera etapa implementada

- [x] La pantalla principal ofrece un único interruptor grande para activar o desactivar la separación.
  - El control anuncia “Activar separación” o “Desactivar separación” según el estado.
  - El estado del interruptor se conserva localmente con AsyncStorage.
- [x] La aplicación muestra indicadores claros para separación, Bluetooth y salida actual.
  - La interfaz distingue entre estado guardado y control nativo todavía pendiente.
- [x] La aplicación permite marcar y desmarcar una lista local de aplicaciones preferidas.
  - Incluye WhatsApp, Telegram, Spotify, YouTube y Jieshuo como selección inicial editable.
  - Las selecciones se conservan al cerrar y abrir la aplicación.
- [x] La aplicación incluye un botón para abrir los ajustes de Bluetooth del sistema.
  - En Android intenta abrir `android.settings.BLUETOOTH_SETTINGS`.
  - En Web muestra una explicación en lugar de fallar silenciosamente.
- [x] La pantalla explica que el enrutamiento individual depende de Android, MagicOS y del dispositivo.
- [x] La interfaz es accesible.
  - Controles táctiles grandes.
  - Roles, estados, etiquetas y ayudas para lector de pantalla.
  - Contraste suficiente y texto que no depende únicamente del color.
- [x] La pantalla funciona en vista previa Web y queda preparada para Expo Go.

## Pendientes de la siguiente etapa

- [ ] Crear módulo nativo Android para consultar dispositivos de audio y usar `AudioManager.setCommunicationDevice` cuando sea aplicable.
- [ ] Añadir detección real de Bluetooth y del dispositivo de comunicación.
- [ ] Evaluar servicio de accesibilidad para detectar la aplicación activa, con permisos explicados.
- [ ] Probar WhatsApp frente a Spotify en el HONOR X7d y registrar el comportamiento real.
- [ ] Preparar una compilación Android instalable después de validar la etapa uno.
