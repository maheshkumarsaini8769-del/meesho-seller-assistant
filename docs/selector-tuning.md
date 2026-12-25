# Selector Tuning Guide (`extension/content.js`)

Meesho's Supplier Panel (`supplier.meesho.com`) may change its HTML attributes or class names over time. All DOM selectors are centralized in the `CONFIG.selectors` object at the top of `extension/content.js`.

## How to Tune Selectors
1. Open a catalog/listing page on `https://supplier.meesho.com/`.
2. Right-click the field you want to read (e.g., **Meesho Price**, **MRP**, **Shipping**) and choose **Inspect**.
3. Copy a stable attribute such as `name`, `data-testid`, `aria-label`, or `placeholder`.
4. Add your selector to the top of the corresponding array in `CONFIG.selectors` inside `extension/content.js`:
   ```js
   sellingPrice: [
     'input[name="your_new_field_name"]',
     // ...existing fallbacks
   ],
   ```
5. Reload the extension in `chrome://extensions` and refresh the Meesho tab.

> **Reminder:** Keep all selectors strictly read-only. Never add code that sets `.value`, calls `.click()`, or dispatches synthetic input events.
