const ENDS = /\borg(?:ani[sz]ation)?\.?$/i;

/** "Studio1 Org". A name that ends in the word already only gets the capital. */
export const orgLabel = (name: string) => (ENDS.test(name.trim()) ? name.trim().replace(ENDS, (word) => `O${word.slice(1)}`) : `${name} Org`);
