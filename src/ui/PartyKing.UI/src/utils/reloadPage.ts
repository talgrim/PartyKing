/** Its own function so that a test can replace it: jsdom cannot reload a page. */
export const reloadPage = (): void => window.location.reload();
