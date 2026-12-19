# MenuPricesCenter.com content and image audit

Audit date: 30 November 2026

## Executive assessment

The site has a strong searchable content model. Restaurant + city + branch pages contain menu tables, prices, location details, editorial checks, FAQs and source notes. The largest opportunities are image metadata accuracy, repetitive recommendation blocks, and consistency between branch claims and menu prices.

## Content strengths

- The individual menu template covers the questions users ask before ordering. It normally includes menu categories, PKR prices, address, phone, hours, FAQs and price-source notes.
- Manderin Chinese is a good editorial model because it names the source menu, dates the check, separates the business from similar names and explains price limitations.
- City archives create a useful local structure. Lahore, Islamabad and Karachi now have descriptive titles, descriptions and short intros.
- The homepage exposes city navigation and many branch guides. This supports discovery when the first visible section is kept focused on the city directory and current guides.

## Content issues to fix

- Hardee's Karachi and Hardee's DHA Phase 1 Karachi describe the same Khayaban-e-Badar, DHA Phase 1 outlet. Compare Search Console clicks and links, merge unique details into one URL and 301 redirect the duplicate.
- McDonald's Model Town has conflicting starting prices in its copy, including Rs 526 and Rs 415. Verify one current source and use one figure consistently.
- Some tables label priced items as “Not available” in the portion or note column. Change this to a precise label such as “portion not stated in source” when that is what the source means.
- Keep chain-level menu prices separate from branch-level claims. State whether a price is a Pakistan chain reference, a delivery price or a branch-confirmed price.
- Replace generic “admin” byline output with a real editorial identity if the site has a responsible editor. Add a short methodology and correction policy to menu guides where possible.
- The homepage repeats latest and trending content. Keep one primary latest block and one compact popular block, then prioritize city and neighborhood navigation.

## Image audit

### Technical findingsss

- Homepage image count is high because the ticker, latest posts, city sections and repeated recommendation modules all load thumbnails. This creates visual repetition and extra image requests.
- The Lahore archive sample had 38 images with alt attributes. The McDonald's and Manderin article samples each had 4 empty-alt thumbnail images in related-post/recommendation modules.
- Article food images use descriptive alt text. Examples include Big Mac, McNuggets and fries. The McDonald's storefront image is visually clear and has the Urdu/English brand signage visible.
- The article thumbnails for recommendations are often 150×150 WebP files. Use responsive sizes and avoid loading repeated 150×150 thumbnails more than once on the same page.

### Accuracy findings

- A McDonald's article contains a thumbnail file named `big-mac-with-fries-1-150x150.webp` with an empty alt in the related-card markup. Give it an empty alt only when the image is purely decorative, or a concise restaurant/card label when it is a navigational image.
- The same page includes related cards whose images and labels do not match the article context. For example, a Hardee's Faisalabad burger image is labelled as Hardee's Lahore, and a generic Pind food image is used for unrelated Karachi article cards. Fix the featured image assignment and alt text at the media/post level.
- The Hardee's burger sample is a generic illustrative burger image, not evidence of the Lahore or Faisalabad branch. Keep “illustrative image” in the caption or nearby note and use a verified branch/storefront image when claiming a location.
- The McDonald's storefront sample appears to be a real storefront, but it should be labelled as the exact branch only if its location is verified. The article itself should disclose when a storefront is from another branch or shown for illustration.
- Food cutouts on white backgrounds are useful for visual interest, but they should not be presented as a verified branch menu photograph. Use source/licence notes in the media caption or article source section.

## Recommended image standard

For each article, use one verified branch/storefront image, one menu or source image where permitted, and one illustrative food image. Set the featured image alt to `[restaurant] [city] branch or menu guide`, set decorative recommendation thumbnails to `alt=""`, and remove unrelated cards. Keep WebP, provide width and height, include `srcset`, lazy-load below-the-fold images, and preload only the first visible hero image.

## Priority order

1. Correct mismatched featured images and alt text in the related-card modules.
2. Reconcile McDonald's prices and the Hardee's duplicate branch guides.
3. Add source date, source type and “illustrative image” labels consistently.
4. Reduce repeated homepage and article recommendation thumbnails.
5. Add an editorial author or methodology block to high-traffic guides.
