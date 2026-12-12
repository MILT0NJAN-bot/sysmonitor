# SysMonitor

Aplicación de escritorio para Windows que visualiza métricas reales de CPU, RAM, GPU, discos, red y procesos en tiempo real.

## Características

- Panel con gráficas de actividad y uso de recursos actual.
- Monitor de procesos con búsqueda, ordenamiento y finalización protegida.
- Detección del sistema y hardware mediante `systeminformation`.
- Lecturas térmicas sin valores inventados: muestra *Sensor no disponible* cuando corresponde.
- Alertas configurables por CPU, RAM y temperatura, con historial de sesión.
- Temas claro/oscuro, configuración persistente y bandeja del sistema.

## Tecnologías

- **TypeScript y TSX:** lógica de la aplicación y componentes tipados.
- **React 19 y React DOM:** interfaz, estado y actualización de vistas.
- **Electron 33 y Node.js:** aplicación de escritorio e integración con Windows.
- **systeminformation 5:** consulta de hardware, métricas y procesos.
- **Vite 6:** servidor de desarrollo y compilación de la interfaz.
- **HTML, CSS y SVG:** estructura, temas y gráficas propias.
- **PowerShell:** consulta complementaria de contadores de red de Windows.
- **localStorage y JSON:** almacenamiento local de preferencias.
- **npm y Git:** gestión de dependencias, scripts y control de versiones.

## Arquitectura

Electron mantiene el acceso al sistema en el proceso principal. El renderer React no tiene acceso a Node ni a comandos del SO: recibe sólo métodos explícitos mediante un preload con `contextIsolation` y `sandbox`. La información procede de `systeminformation`.

## Instalación y ejecución

```bash
npm ci
npm run dev
```

Para verificar los tipos y compilar:

```bash
npm run typecheck
npm run build
```

La ejecución local se realiza con `npm run dev`. El empaquetado como instalador está pendiente; `npm start` en una copia sin empaquetar requiere que el servidor de Vite esté disponible en `127.0.0.1:5173`.

## Estructura

- `electron/`: proceso principal, IPC seguro y bandeja.
- `src/`: interfaz React, componentes, tipos y estilos.

## Limitaciones

Las temperaturas, VRAM, frecuencias y rutas de procesos dependen de los drivers, hardware, permisos y del sistema operativo. SysMonitor muestra explícitamente la ausencia de datos; no los estima.

## Roadmap

- Empaquetado instalable con electron-builder.
- Exportación de histórico y notificaciones nativas configurables.
- Soporte para más sensores mediante proveedores opcionales.

## Licencia

Este proyecto se distribuye bajo la [licencia MIT](LICENSE).
