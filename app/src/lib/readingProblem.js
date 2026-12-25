export class ReadingProblem extends Error {
  constructor(message, next = 'choose') {
    super(message);
    this.name = 'ReadingProblem';
    this.next = next;
  }
}
