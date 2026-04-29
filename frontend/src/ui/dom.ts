function requiredById(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Leibniz UI missing #${id}`);
  }
  return el;
}

function requiredForm(id: string): HTMLFormElement {
  const el = requiredById(id);
  if (!(el instanceof HTMLFormElement)) {
    throw new Error(`Leibniz UI #${id} is not a form`);
  }
  return el;
}

function requiredUList(id: string): HTMLUListElement {
  const el = requiredById(id);
  if (!(el instanceof HTMLUListElement)) {
    throw new Error(`Leibniz UI #${id} is not a ul`);
  }
  return el;
}

function requiredButton(id: string): HTMLButtonElement {
  const el = requiredById(id);
  if (!(el instanceof HTMLButtonElement)) {
    throw new Error(`Leibniz UI #${id} is not a button`);
  }
  return el;
}

const syncModes = document.querySelectorAll<HTMLInputElement>(
  'input[name="sync-mode"]'
);
if (syncModes.length === 0) {
  throw new Error('Leibniz UI missing input[name="sync-mode"]');
}

export interface ReaderElements {
  feedList: HTMLUListElement;
  itemList: HTMLUListElement;
  contentHead: HTMLElement;
  addForm: HTMLFormElement;
  syncNow: HTMLButtonElement;
  clearItems: HTMLButtonElement;
  syncStatus: HTMLElement;
  syncModes: NodeListOf<HTMLInputElement>;
  loadMore: HTMLButtonElement;
  loadMoreWrap: HTMLElement;
}

export const els: ReaderElements = {
  feedList: requiredUList("feed-list"),
  itemList: requiredUList("item-list"),
  contentHead: requiredById("content-head"),
  addForm: requiredForm("add-form"),
  syncNow: requiredButton("sync-now"),
  clearItems: requiredButton("clear-items"),
  syncStatus: requiredById("sync-status"),
  syncModes,
  loadMore: requiredButton("load-more"),
  loadMoreWrap: requiredById("load-more-wrap"),
};
