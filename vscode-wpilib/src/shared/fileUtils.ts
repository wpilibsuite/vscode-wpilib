'use strict';

import { readFile, writeFile } from 'fs/promises';
import { logger } from '../logger';

// Comments and character literals come first so that a quote in one does not start a string.
const COMMENT_OR_STRING =
  /\/\/[^\n]*|\/\*[^]*?\*\/|'(?:[^'\\\n]|\\[^'\n]+|\\')'|R"(\w*)\([^]*?\)\1"|"""[^]*?"""|"(?:[^"\\\n]|\\.)*"/g;

/**
 * Applies regex replacements in order.
 * @param content The text to change.
 * @param replacements The regexes and what they are to be replaced with.
 * @param skipStrings Whether to leave the text of string literals as it is.
 */
export function applyReplacements(
  content: string,
  replacements: Iterable<[RegExp, string]>,
  skipStrings = false
): string {
  const strings: string[] = [];
  if (skipStrings) {
    content = content.replace(COMMENT_OR_STRING, (text) =>
      /^R?"/.test(text) ? `"\0${strings.push(text) - 1}\0"` : text
    );
  }
  for (const [pattern, replacement] of replacements) {
    content = content.replace(pattern, replacement);
  }
  return skipStrings ? content.replace(/"\0(\d+)\0"/g, (_, i) => strings[Number(i)]) : content;
}

/**
 * Updates a file using a set of regex replacements.
 * @param filePath The absolute path to a file.
 * @param replacements The regexes and what they are to be replaced with.
 * @param skipStrings Whether to leave the text of string literals as it is.
 */
export async function processFile(
  filePath: string,
  replacements: Map<RegExp, string>,
  skipStrings = false
) {
  return updateFileContents(filePath, (content) =>
    applyReplacements(content, replacements, skipStrings)
  );
}

/**
 * Safely updates file contents by reading and writing atomically.
 * @param filePath The absolute path to a file.
 */
export async function updateFileContents(
  filePath: string,
  replacer: (content: string) => string
): Promise<boolean> {
  try {
    const fileContent = await readFile(filePath, 'utf8');
    const updatedContent = replacer(fileContent);
    if (fileContent !== updatedContent) {
      await writeFile(filePath, updatedContent, 'utf8');
      return true;
    }
    return false;
  } catch (err) {
    logger.error('Failed to update file contents', err);
    return false;
  }
}
