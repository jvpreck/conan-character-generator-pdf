import { jsPDF } from 'jspdf';
import autoTable, { RowInput, UserOptions } from 'jspdf-autotable';
import { Character } from './character';
import { Block, CharacterDocument, ICard, ITable } from './characterDocument';
import { downloadFile, exportFileName } from './fileDownload';

type Color = [number, number, number];

// Millimetres on an A4 page
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 15;
const BOTTOM = PAGE_HEIGHT - 18;
const CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN;
const CARDS_PER_ROW = 4;
const CARD_GAP = 4;

const POINT = 0.3528;
const FONT = 'times';
const TEXT_SIZE = 10;
const LINE = TEXT_SIZE * POINT * 1.25;

// The olive green of the generator itself
const ACCENT: Color = [95, 100, 62];
const INK: Color = [30, 28, 22];
const RULE: Color = [190, 188, 172];

/** Creates the same document as the Markdown export, laid out as an A4 PDF. Runs entirely in the browser. */
export class PdfExporter {
  private _doc = new jsPDF({ unit: 'mm', format: 'a4' });
  private _y = MARGIN;

  static export(character: Character): Blob {
    const exporter = new PdfExporter();
    CharacterDocument.create(character).forEach((block) => exporter.render(block));
    exporter.addFooters(character);
    return exporter._doc.output('blob');
  }

  static download(character: Character) {
    downloadFile(PdfExporter.export(character), exportFileName(character, 'pdf'));
  }

  private render(block: Block) {
    switch (block.type) {
      case 'title':
        return this.title(block.text, block.subtitle);
      case 'heading':
        return this.heading(block.text, block.level, block.newPage);
      case 'paragraph':
        return this.paragraph(block.text, block.lead);
      case 'list':
        return this.list(block.items);
      case 'table':
        return this.table(block);
      case 'cards':
        return this.cards(block.cards);
    }
  }

  private title(text: string, subtitle: string) {
    this.font('bold', 24, ACCENT);
    this._doc.splitTextToSize(printable(text), CONTENT_WIDTH).forEach((line: string) => {
      this._y += 8;
      this._doc.text(line, MARGIN, this._y);
    });

    this.font('italic', TEXT_SIZE, INK);
    this._y += 6;
    this._doc.text(printable(subtitle), MARGIN, this._y);
    this._y += 2;
  }

  private heading(text: string, level: 2 | 3, newPage?: boolean) {
    const size = level === 2 ? 16 : 12.5;

    if (newPage) {
      this.addPage();
    } else {
      this._y += level === 2 ? 5 : 3;
      // Keep the heading together with the start of what follows
      this.ensureSpace(24);
    }

    this.font('bold', size, ACCENT);
    this._y += size * POINT;
    this._doc.text(printable(text), MARGIN, this._y);
    this._y += 1.8;

    this._doc.setDrawColor(...(level === 2 ? ACCENT : RULE));
    this._doc.setLineWidth(level === 2 ? 0.6 : 0.2);
    this._doc.line(MARGIN, this._y, PAGE_WIDTH - MARGIN, this._y);
    this._y += 2;
  }

  private paragraph(text: string, lead?: string) {
    if (lead) {
      this.ensureSpace(3 * LINE);
      this.font('bold', TEXT_SIZE, INK);
      this._y += LINE;
      this._doc.text(printable(lead), MARGIN, this._y);
    }

    if (text) {
      this.lines(text, MARGIN);
    }

    this._y += 1.5;
  }

  private list(items: string[]) {
    if (items.length === 0) {
      return this.paragraph('None');
    }

    items.forEach((item) => {
      this.ensureSpace(LINE);
      this.font('normal', TEXT_SIZE, INK);
      this._doc.text('\u2022', MARGIN + 1, this._y + LINE);
      this.lines(item, MARGIN + 5);
    });

    this._y += 1.5;
  }

  private table(table: ITable) {
    const hasHeaders = table.headers.some((h) => h.length > 0);

    this._y = this.autoTable({
      startY: this._y + 1,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: PAGE_HEIGHT - BOTTOM },
      head: hasHeaders ? [table.headers.map(printable)] : undefined,
      body: table.rows.map((row) => row.map(printable)),
      styles: { fontSize: 9.5 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 42 } },
    });
  }

  private cards(cards: ICard[]) {
    const width = (CONTENT_WIDTH - (CARDS_PER_ROW - 1) * CARD_GAP) / CARDS_PER_ROW;

    for (let i = 0; i < cards.length; i += CARDS_PER_ROW) {
      const row = cards.slice(i, i + CARDS_PER_ROW);
      this.ensureSpace(12 + 5.5 * Math.max(...row.map((c) => c.table.rows.length)));

      const top = this._y + 1;
      const bottoms = row.map((card, column) => {
        const left = MARGIN + column * (width + CARD_GAP);
        const [skill] = card.table.headers;
        const head: RowInput[] = [
          [
            { content: printable(card.title), colSpan: 3, styles: { fontSize: 11 } },
            { content: card.value.toString(), styles: { fontSize: 11, halign: 'center' } },
          ],
          [skill, 'Exp', 'Foc', 'TN'].map((content, n) => ({
            content,
            styles: { fillColor: [255, 255, 255], textColor: INK, fontSize: 8, halign: n === 0 ? 'left' : 'center' },
          })),
        ];

        return this.autoTable({
          startY: top,
          margin: { left, right: PAGE_WIDTH - left - width },
          tableWidth: width,
          head,
          body: card.table.rows.map((cells) => cells.map(printable)),
          styles: { fontSize: 9, cellPadding: { top: 0.7, bottom: 0.7, left: 1, right: 0.5 } },
          columnStyles: {
            0: { cellWidth: width - 24 },
            1: { cellWidth: 8, halign: 'center' },
            2: { cellWidth: 8, halign: 'center' },
            3: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
          },
        });
      });

      this._y = Math.max(...bottoms) + 2;
    }
  }

  /** Draws a table in the common style and returns the position of its bottom edge. */
  private autoTable(options: UserOptions): number {
    autoTable(this._doc, {
      theme: 'plain',
      headStyles: { fillColor: ACCENT, textColor: [255, 255, 255], fontStyle: 'bold' },
      ...options,
      styles: {
        font: FONT,
        textColor: INK,
        lineColor: RULE,
        lineWidth: { bottom: 0.15 },
        cellPadding: { top: 1, bottom: 1, left: 1.5, right: 1.5 },
        overflow: 'linebreak',
        ...options.styles,
      },
      rowPageBreak: 'avoid',
    });

    return (this._doc as any).lastAutoTable.finalY + 1;
  }

  private lines(text: string, left: number) {
    this.font('normal', TEXT_SIZE, INK);
    this._doc.splitTextToSize(printable(text), PAGE_WIDTH - MARGIN - left).forEach((line: string) => {
      if (this.ensureSpace(LINE)) {
        this.font('normal', TEXT_SIZE, INK);
      }
      this._y += LINE;
      this._doc.text(line, left, this._y);
    });
  }

  private font(style: string, size: number, color: Color) {
    this._doc.setFont(FONT, style);
    this._doc.setFontSize(size);
    this._doc.setTextColor(...color);
  }

  private ensureSpace(height: number) {
    if (this._y + height > BOTTOM) {
      this.addPage();
      return true;
    }

    return false;
  }

  private addPage() {
    this._doc.addPage();
    this._y = MARGIN;
  }

  private addFooters(character: Character) {
    const pages = this._doc.getNumberOfPages();

    for (let page = 1; page <= pages; page++) {
      this._doc.setPage(page);
      this.font('normal', 8, INK);
      this._doc.text(printable(character.name || 'Unnamed character'), MARGIN, PAGE_HEIGHT - 9, {
        maxWidth: CONTENT_WIDTH - 30,
      });
      this._doc.text(`${page} / ${pages}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 9, { align: 'right' });
    }
  }
}

/** The fonts built into PDF only have Western European characters, so others lose their accents or become "?". */
function printable(text: string) {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split('')
    .map((char) => (isWestern(char) ? char : char.normalize('NFD').charAt(0)))
    .map((char) => (isWestern(char) ? char : '?'))
    .join('');
}

function isWestern(char: string) {
  return char.charCodeAt(0) <= 0xff || '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'.indexOf(char) > -1;
}
