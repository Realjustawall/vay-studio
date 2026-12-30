export async function callHostAction(action, value, timeout = 10000) {
  if (!Number.isSafeInteger(value)) throw new Error('Connection input must be a safe integer.');
  const controller = new AbortController();
  let timer;
  try {
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Connection timed out.'));
      }, timeout);
    });
    const result = await Promise.race([
      Promise.resolve().then(() => action({value, signal: controller.signal})),
      limit
    ]);
    if (!Number.isSafeInteger(result)) throw new Error('Connection result must be a safe integer.');
    return result;
  } finally {
    clearTimeout(timer);
  }
}
