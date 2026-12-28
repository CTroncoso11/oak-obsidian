import { getLanguage } from 'obsidian';
import type { OakLang } from 'oak-format/embedded';

const TEXTS = {
  es: {
    create: 'Crear un diagrama',
    name: 'Diagrama',
    starter: 'flow right\nidea "Idea"\ndiagram "Diagrama"\nidea -> diagram\n',
    toggleText: 'Mostrar u ocultar el texto',
    page: 'Página',
    goTo: 'Ver',
    nextProblem: 'Problema siguiente',
    problemOf: (at: number, all: number): string => `${at} de ${all}`,
    fixes: {
      use: (word: string): string => `Usar ${word}`,
      create: (name: string): string => `Crear ${name}`,
      close: (text: string): string => `Cerrar con ${text}`,
      add: (text: string): string => `Agregar ${text}`,
      remove: 'Quitar',
    },
    noFile: (path: string): string => `No está el archivo «${path}».`,
  },
  en: {
    create: 'Create a diagram',
    name: 'Diagram',
    starter: 'flow right\nidea "Idea"\ndiagram "Diagram"\nidea -> diagram\n',
    toggleText: 'Show or hide the text',
    page: 'Page',
    goTo: 'Show',
    nextProblem: 'Next problem',
    problemOf: (at: number, all: number): string => `${at} of ${all}`,
    fixes: {
      use: (word: string): string => `Use ${word}`,
      create: (name: string): string => `Create ${name}`,
      close: (text: string): string => `Close with ${text}`,
      add: (text: string): string => `Add ${text}`,
      remove: 'Remove',
    },
    noFile: (path: string): string => `There is no file “${path}”.`,
  },
};

export const lang = (): OakLang => (getLanguage().startsWith('es') ? 'es' : 'en');

export const texts = (): (typeof TEXTS)['es'] => TEXTS[lang()];
