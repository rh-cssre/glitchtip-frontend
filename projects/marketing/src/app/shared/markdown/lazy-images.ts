// The first image (often the LCP) loads eagerly; later ones lazy-load only with a size.
export function lazyImages(html: string): string {
  let first = true;
  return html.replace(/<img(?=[\s/>])[^>]*>/gi, (tag) => {
    if (first) {
      first = false;
      return tag.replace(/\sloading=(["'])lazy\1/i, "");
    }
    const sized = /\swidth=/i.test(tag) && /\sheight=/i.test(tag);
    return !sized || /\sloading=/i.test(tag)
      ? tag
      : tag.replace(/^<img/i, '<img loading="lazy" decoding="async"');
  });
}
