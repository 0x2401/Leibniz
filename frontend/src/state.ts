export interface ReaderState {
  selectedFeedId: number | null;
  syncTimer: ReturnType<typeof setInterval> | null;
  feedErrorById: Map<number, string>;
}

export const readerState: ReaderState = {
  selectedFeedId: null,
  syncTimer: null,
  feedErrorById: new Map(),
};
