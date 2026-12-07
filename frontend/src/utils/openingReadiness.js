const pending = new Set();
let tracking = true;

export function trackOpeningTask(task) {
  if (!tracking) return;

  pending.add(task);
  const remove = () => pending.delete(task);
  task.then(remove, remove);
}

export function stopTrackingOpening() {
  tracking = false;
  pending.clear();
}

export async function waitForOpeningContent() {
  do {
    await Promise.allSettled([...pending]);
    // Let React commit the loaded content and start any dependent requests.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  } while (pending.size);
}
