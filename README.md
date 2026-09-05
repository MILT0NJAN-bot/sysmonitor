# SysMonitor

Aplicación de escritorio para Windows que visualiza métricas reales de CPU, RAM, GPU, discos, red y procesos en tiempo real.

## Características

- Panel con gráficas de los últimos 60 segundos y uso de recursos actual.
- Monitor de procesos con búsqueda, ordenamiento y finalización protegida.
- Detección del sistema y hardware mediante `systeminformation`.
- Lecturas térmicas sin valores inventados: muestra *Sensor no disponible* cuando corresponde.
- Alertas configurables por CPU, RAM y temperatura, con historial de sesión.
- Temas claro/oscuro, configuración persistente y bandeja del sistema.

## Arquitectura

Electron mantiene el acceso al sistema en el proceso principal. El renderer React no tiene acceso a Node ni a comandos del SO: recibe sólo métodos explícitos mediante un preload con `contextIsolation` y `sandbox`. La información procede de `systeminformation`.

## Instalación y ejecución

```bash
npm install
npm run dev
```

Para generar la versión de producción:

```bash
npm run build
npm start
```

## Estructura

- `electron/`: proceso principal, IPC seguro y bandeja.
- `src/`: interfaz React, componentes, tipos y estilos.

## Limitaciones

Las temperaturas, VRAM, frecuencias y rutas de procesos dependen de los drivers, hardware, permisos y del sistema operativo. SysMonitor muestra explícitamente la ausencia de datos; no los estima.

## Roadmap

- Empaquetado instalable con electron-builder.
- Exportación de histórico y notificaciones nativas configurables.
- Soporte para más sensores mediante proveedores opcionales.
