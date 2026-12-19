interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function offerInstall() {
  const standalone = matchMedia('(display-mode: standalone)');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios && !/Android|Mobi/i.test(navigator.userAgent)) return;
  if (standalone.matches || ('standalone' in navigator && navigator.standalone)) return;

  const offer = document.querySelector<HTMLElement>('#install')!;
  const action = document.querySelector<HTMLButtonElement>('#installAction')!;
  const help = document.querySelector<HTMLElement>('#installHelp')!;
  let pending: InstallPrompt | undefined;
  let dismissed = false;

  function dismiss() {
    dismissed = true;
    offer.hidden = true;
    pending = undefined;
  }

  window.addEventListener('beforeinstallprompt', event => {
    if (!('prompt' in event) || typeof event.prompt !== 'function') return;
    event.preventDefault();
    if (dismissed) return;
    pending = event as InstallPrompt;
    action.hidden = false;
    help.hidden = true;
  });
  window.addEventListener('appinstalled', dismiss);
  standalone.addEventListener('change', dismiss);
  document.querySelector<HTMLButtonElement>('#dismiss')!.onclick = dismiss;
  action.onclick = async () => {
    if (pending) {
      const prompt = pending;
      pending = undefined;
      try {
        await prompt.prompt();
        dismiss();
        return;
      } catch (error) {
        console.warn('Native installation unavailable. Showing manual steps.', error);
      }
    }
    action.hidden = true;
    help.textContent = ios
      ? 'In Safari, tap Share → Add to Home Screen → Add.'
      : 'Open the browser menu and choose Install app or Add to Home screen.';
    help.hidden = false;
  };
  offer.hidden = false;
}
