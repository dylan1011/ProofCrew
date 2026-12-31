---
title: Try the product and see its screens
description: Start the product in a safe copy, look at real pictures of every screen, and give the crew your opinion.
---
Do not trust a report alone. Look at the product yourself, also while the crew is still working.

## Start it

In the office, press **Try it** in the work panel. Or use the terminal:

```sh
proofcrew preview
```

The product runs in a throwaway copy, in the locked room and without internet. You can click everything and enter anything. It is gone when you stop it, and your project stays as it was.

This works for products with a web page. For a command line tool, use the start command from `proofcrew report`.

## Pictures of the real screens

After every phase, plain code starts the product and takes pictures of up to 8 screens, on a computer and on a phone. It takes them before each review by the User lab too. You see the newest one in the work panel, and all of them under **Product**. The User lab and Amara get the same pictures, so they judge what really exists and not what the code promises.

This needs Chrome, Chromium or Edge on the computer. `proofcrew doctor` tells you if no browser was found. Pages can talk only to the product, not to the internet.

## Say what you do not like

```sh
proofcrew ticket "On the phone, the save button is under the keyboard"
```

## It does not start

You see the last words of the product and the code [PC504](errors.md#pc504). Give the words to the crew as a ticket. A product that needs another service on the internet cannot run in the safe copy.
