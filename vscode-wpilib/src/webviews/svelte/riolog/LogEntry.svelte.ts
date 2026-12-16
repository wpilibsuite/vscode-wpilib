import { parseAnsiString, type AnsiSegment } from '../../../riolog/ansi/ansiparser';
import {
  MessageType,
  type IErrorMessage,
  type IPrintMessage,
} from '../../../riolog/shared/message';

export type RioLogMessage = IPrintMessage | IErrorMessage;

let nextId = 1;

export class LogEntry {
  readonly id = nextId++;
  readonly message: RioLogMessage;
  readonly lines: AnsiSegment[][];
  readonly searchText: string;
  expanded = $state(false);

  constructor(message: RioLogMessage) {
    this.message = message;
    const baseText =
      message.messageType === MessageType.Print
        ? (message as IPrintMessage).line
        : (message as IErrorMessage).details;
    this.lines = baseText
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) =>
        line.includes('\u001b[') ? parseAnsiString(line) : [{ text: line, state: {} }]
      );
    const searchLines = this.lines.map((line) => line.map((segment) => segment.text).join(''));
    if (message.messageType !== MessageType.Print) {
      const err = message as IErrorMessage;
      searchLines.push(err.details, err.location, err.callStack);
    }
    this.searchText = searchLines.join('\n').toLowerCase();
  }
}
