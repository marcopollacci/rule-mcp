/** Mask inline code spans and URLs before the prose rewrite rules run. */

function inlineCodeEnd(line, start) {
  let i = start + 1;
  let expressionDepth = 0;

  while (i < line.length) {
    const character = line[i];

    if (character === "\\") {
      i += 2;
      continue;
    }

    if (expressionDepth === 0) {
      if (character === "`") {
        return i;
      }

      if (character === "$" && line[i + 1] === "{") {
        expressionDepth = 1;
        i += 2;
        continue;
      }
    } else {
      switch (character) {
        case "`": {
          const nestedEnd = inlineCodeEnd(line, i);

          if (nestedEnd === -1) {
            return -1;
          }

          i = nestedEnd + 1;
          continue;
        }
        case '"':
        case "'": {
          const quote = character;

          i++;
          while (i < line.length) {
            if (line[i] === "\\") {
              i += 2;
              continue;
            }

            if (line[i] === quote) {
              i++;
              break;
            }

            i++;
          }

          continue;
        }
        case "{": {
          expressionDepth++;
          break;
        }
        case "}": {
          expressionDepth--;
          break;
        }
        default: {
          break;
        }
      }
    }

    i++;
  }

  return -1;
}

/**
 * Replace every inline code span and URL with a placeholder.
 *
 * @param {string} line
 * @returns {{ work: string, spans: string[] }}
 */
export function maskLine(line) {
  const spans = [];
  const protect = (match) => {
    spans.push(match);

    return `__FP_SPAN_${spans.length - 1}__`;
  };
  let work = "";
  let index = 0;

  while (index < line.length) {
    if (line[index] === "`") {
      const end = inlineCodeEnd(line, index);

      if (end !== -1) {
        work += protect(line.slice(index, end + 1));
        index = end + 1;
        continue;
      }
    }

    if ((line.startsWith("http://", index) || line.startsWith("https://", index)) && (index === 0 || !/\w/.test(line[index - 1]))) {
      const match = /^https?:\/\/[^\s`]+/.exec(line.slice(index));

      if (match) {
        work += protect(match[0]);
        index += match[0].length;
        continue;
      }
    }

    work += line[index];
    index++;
  }

  return { work, spans };
}
