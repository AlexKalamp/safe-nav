declare module '*.geojson' {
  const data: unknown;
  export default data;
}

// Stylesheets imported by the web build, such as MapLibre's.
declare module '*.css';
