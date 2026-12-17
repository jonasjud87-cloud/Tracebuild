/** Produkt anlegen und mit der Idee verknüpfen, mit Rückbau bei Teilfehlern. Rein, Zugriffe werden übergeben. */

export type AdoptOps = {
  /** null: nicht angelegt. */
  insertProduct: () => Promise<{ id: string; slug: string } | null>;
  /** false oder Ausnahme: nicht verknüpft. */
  link: (productId: string) => Promise<boolean>;
  removeProduct: (productId: string) => Promise<void>;
  revertStatus: () => Promise<void>;
};

/** Scheitert ein Schritt, wird das Produkt gelöscht und der Ideenstatus zurückgesetzt. */
export async function adoptWithRollback(ops: AdoptOps): Promise<{ slug: string } | null> {
  let productId: string | null = null;
  try {
    const product = await ops.insertProduct();
    if (product) {
      productId = product.id;
      if (await ops.link(product.id)) return { slug: product.slug };
    }
  } catch (e) {
    console.error("Idee übernehmen", e instanceof Error ? e.name : "unbekannt");
  }
  // Beide Rückbauschritte versuchen, auch wenn der erste scheitert.
  if (productId) await ops.removeProduct(productId).catch(() => console.error("Idee übernehmen: Produkt nicht gelöscht", productId));
  await ops.revertStatus().catch(() => console.error("Idee übernehmen: Status nicht zurückgesetzt"));
  return null;
}
