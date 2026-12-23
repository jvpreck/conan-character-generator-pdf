import { Character } from './character';
import { Block, CharacterDocument, ITable } from './characterDocument';
import { downloadFile, exportFileName } from './fileDownload';

/** Creates a Markdown document with the finished character sheet and an annex of all decisions taken. */
export class MarkdownExporter {
  static export(character: Character): string {
    return CharacterDocument.create(character).map(MarkdownExporter.render).join('\n\n') + '\n';
  }

  static download(character: Character) {
    const blob = new Blob([MarkdownExporter.export(character)], { type: 'text/markdown;charset=utf-8' });
    downloadFile(blob, exportFileName(character, 'md'));
  }

  private static render(block: Block): string {
    switch (block.type) {
      case 'title':
        return `# ${escape(block.text)}\n\n*${escape(block.subtitle)}*`;
      case 'heading':
        return `${block.newPage ? '---\n\n' : ''}${block.level === 2 ? '##' : '###'} ${escape(block.text)}`;
      case 'paragraph':
        return [block.lead ? `**${escape(block.lead)}**` : '', escape(block.text)].filter((t) => t).join(' ');
      case 'list':
        return block.items.length > 0 ? block.items.map((item) => `- ${escape(item)}`).join('\n') : 'None';
      case 'table':
        return renderTable(block);
      case 'cards':
        return block.cards.map((c) => `#### ${escape(c.title)} ${c.value}\n\n${renderTable(c.table)}`).join('\n\n');
    }
  }
}

function renderTable(table: ITable) {
  const line = (cells: string[]) => `| ${cells.map(escape).join(' | ')} |`;
  return [line(table.headers), `|${table.headers.map(() => ' --- |').join('')}`, ...table.rows.map(line)].join('\n');
}

/** Keeps a value on one line and stops it from being read as Markdown or HTML. */
function escape(text: string) {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/([\\|*_`<>])/g, '\\$1');
}
