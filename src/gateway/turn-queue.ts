// One active Agent run across private sessions in this Gateway.
export class TurnQueue {
  private tail = Promise.resolve();
  private pending = 0;

  get busy() {
    return this.pending > 0;
  }

  run<T>(operation: () => Promise<T>): Promise<T> {
    this.pending++;
    const result = this.tail.then(operation).finally(() => { this.pending--; });
    this.tail = result.then(() => undefined, () => undefined);
    return result;
  }
}
