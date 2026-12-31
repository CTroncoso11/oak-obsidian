declare module '*.svg' {
  const text: string;
  export default text;
}

declare module 'virtual:oak-icon-names' {
  /** The names of the icons that have a file, by what goes before the colon, with a space between them. */
  export const names: Readonly<Record<string, string>>;
}
