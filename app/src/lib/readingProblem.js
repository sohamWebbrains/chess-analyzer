export class ReadingProblem extends Error {
  constructor(message) {
    super(message);
    this.name = 'ReadingProblem';
  }
}
