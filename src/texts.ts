import { getLanguage } from 'obsidian';
import type { OakLang } from 'oak-format/embedded';

const TEXTS = {
  es: {
    create: 'Crear un diagrama',
    name: 'Diagrama',
    starter: 'flow right\nidea "Idea"\ndiagram "Diagrama"\nidea -> diagram\n',
    toggleText: 'Mostrar u ocultar el texto',
    page: 'Página',
    noFile: (path: string): string => `No está el archivo «${path}».`,
  },
  en: {
    create: 'Create a diagram',
    name: 'Diagram',
    starter: 'flow right\nidea "Idea"\ndiagram "Diagram"\nidea -> diagram\n',
    toggleText: 'Show or hide the text',
    page: 'Page',
    noFile: (path: string): string => `There is no file “${path}”.`,
  },
};

export const lang = (): OakLang => (getLanguage().startsWith('es') ? 'es' : 'en');

export const texts = (): (typeof TEXTS)['es'] => TEXTS[lang()];
