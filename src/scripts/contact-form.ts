// Contact form behavior shared by the main page and the contact design tests.
export function initContactForm(form: HTMLFormElement) {
  const button = form.querySelector<HTMLButtonElement>('.submit')!;
  const status = form.querySelector<HTMLElement>('.status')!;
  const servicesError = form.querySelector<HTMLElement>('.services-error')!;
  const boxes = [...form.querySelectorAll<HTMLInputElement>('input[name="services"]')];
  const labels = button.querySelectorAll<HTMLElement>('[data-label]');
  const setLabel = (t: string) => labels.forEach((l) => (l.textContent = t));
  const msg: Record<string, string> = JSON.parse(form.dataset.messages!);

  const preset = new URLSearchParams(location.search).get('servicio');
  boxes.forEach((b) => (b.checked = b.value === preset));

  const servicesOk = () => {
    const ok = boxes.some((b) => b.checked);
    servicesError.hidden = ok;
    servicesError.textContent = ok ? '' : msg.servicesRequired;
    return ok;
  };
  boxes.forEach((box) => box.addEventListener('change', () => !servicesError.hidden && servicesOk()));

  let resetLabel: ReturnType<typeof setTimeout> | undefined;
  const hasChanges = () => Array.from(form.elements).some((element) => {
    if (element instanceof HTMLInputElement) {
      if (element.type === 'checkbox') return element.checked !== (element.defaultChecked || element.value === preset);
      return element.value !== element.defaultValue;
    }
    if (element instanceof HTMLTextAreaElement) return element.value !== element.defaultValue;
    if (element instanceof HTMLSelectElement) return element.selectedIndex !== 0;
    return false;
  });
  const warnOnLeave = (event: BeforeUnloadEvent) => {
    if (!hasChanges()) return;
    event.preventDefault();
  };
  form.addEventListener('input', () => {
    if (hasChanges()) window.addEventListener('beforeunload', warnOnLeave);
    else window.removeEventListener('beforeunload', warnOnLeave);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.classList.remove('error');
    if (!form.reportValidity()) return;
    if (!servicesOk()) {
      boxes[0]?.focus();
      return;
    }
    clearTimeout(resetLabel);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    setLabel(msg.sending);
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '');
      form.reset();
      window.removeEventListener('beforeunload', warnOnLeave);
      setLabel(msg.sent);
      status.textContent = msg.success;
      form.dispatchEvent(new CustomEvent('sent'));
      resetLabel = setTimeout(() => setLabel(msg.submit), 4000);
    } catch (err) {
      setLabel(msg.submit);
      status.classList.add('error');
      status.textContent = [(err as Error).message, msg.fallback].filter(Boolean).join(' ');
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });

  return { servicesOk };
}
