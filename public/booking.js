function openBooking(serviceIndex = 0, details = '') {
  const draft = location.protocol === 'file:' || location.hostname.endsWith('.github.io')
  showModal(draft ? 'Заявка на запись' : 'Онлайн-запись', `
    <form class="booking" id="booking">
      ${draft ? '<div class="booking-note">Отправьте заявку мастеру. Время нужно подтвердить.</div>' : ''}
      <label class="field">Услуга
        <select name="service" required></select>
        <span class="booking-details" hidden></span>
      </label>
      <label class="field">Дата визита
        <select name="date" required></select>
      </label>
      ${draft ? `
      <label class="field">Желаемое время (МСК)
        <select name="time" required></select>
      </label>
      <label class="field">Текст заявки
        <textarea readonly rows="5"></textarea>
      </label>
      <div class="booking-actions">
        <button type="button" class="btn" data-copy>Скопировать</button>
        ${typeof navigator.share === 'function' ? '<button type="button" class="btn" data-share>Поделиться</button>' : ''}
      </div>
      <div role="status" class="booking-feedback"></div>
      ` : `
      <fieldset>
        <legend>Свободное время <span>МСК</span></legend>
        <div class="booking-slots" aria-live="polite"></div>
      </fieldset>
      <div class="booking-contact">
        <label class="field">Имя
          <input name="name" autocomplete="given-name" placeholder="Ваше имя" required maxlength="100">
        </label>
        <label class="field">Телефон
          <input name="phone" type="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" required maxlength="40">
        </label>
      </div>
      <div class="booking-terms">
        <input id="booking-consent" type="checkbox" required>
        <div><label for="booking-consent">Даю согласие на обработку персональных данных.</label>
        <button type="button" data-policy>Политика конфиденциальности</button></div>
      </div>
      <div class="booking-error" role="alert"></div>
      <button type="submit" class="btn" disabled>Подтвердить запись</button>
      `}
    </form>
  `)
  const form = document.getElementById('booking')
  const { service, date, name, phone } = form.elements
  const hint = form.querySelector('.booking-details')
  const times = form.querySelector('.booking-slots')
  const error = form.querySelector('.booking-error')
  const submit = form.querySelector('[type=submit]')
  const initial = Number(serviceIndex) || 0
  services.forEach((item, i) => service.add(new Option(item.name, i)))
  service.value = initial
  hint.textContent = details
  service.onchange = () => { hint.hidden = !details || Number(service.value) !== initial }
  service.onchange()
  const serviceTitle = () => services[service.value].name + (hint.hidden ? '' : ' · ' + details)

  const moscow = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  })
  const now = Object.fromEntries(moscow.formatToParts().map(part => [part.type, part.value]))
  const day = new Date(Date.UTC(now.year, Number(now.month) - 1, now.day))
  const dayLabel = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'UTC', day: 'numeric', month: 'long', weekday: 'short'
  })
  for (let i = 0; i < 30; i++) {
    const prefix = ['Сегодня · ', 'Завтра · '][i] || ''
    date.add(new Option(prefix + dayLabel.format(day), day.toISOString().slice(0, 10)))
    day.setUTCDate(day.getUTCDate() + 1)
  }
  if (Number(now.hour) >= 20) date.selectedIndex = 1

  if (draft) {
    const time = form.elements.time
    const message = form.querySelector('textarea')
    const feedback = form.querySelector('.booking-feedback')
    const share = form.querySelector('[data-share]')
    form.onsubmit = event => event.preventDefault()
    if (Number(now.hour) >= 20) date.options[0].disabled = true
    function updateText() {
      const when = date.value.split('-').reverse().join('.')
      message.value = `Здравствуйте! Хочу записаться в APEX на ${when} в ${time.value} МСК.\nУслуга: ${serviceTitle()}.\nПодтвердите, пожалуйста, время визита.`
      feedback.textContent = ''
    }
    date.onchange = () => {
      const previous = time.value
      time.replaceChildren()
      const start = date.selectedIndex === 0 ? Math.max(9, Number(now.hour) + 1) : 9
      for (let hour = start; hour < 21; hour++) {
        const slot = String(hour).padStart(2, '0') + ':00'
        time.add(new Option(slot, slot, false, previous === slot))
      }
    }
    date.onchange()
    updateText()
    form.onchange = updateText
    form.querySelector('[data-copy]').onclick = async () => {
      try {
        await navigator.clipboard.writeText(message.value)
        feedback.textContent = 'Текст скопирован. Отправьте его мастеру в мессенджере.'
      } catch {
        message.focus()
        message.select()
        message.setSelectionRange(0, message.value.length)
        feedback.textContent = 'Скопируйте выделенный текст вручную и отправьте мастеру.'
      }
    }
    if (share) share.onclick = async () => {
      feedback.textContent = ''
      try {
        await navigator.share({ text: message.value })
        feedback.textContent = 'Для записи дождитесь подтверждения мастера.'
      } catch (err) {
        feedback.textContent = err.name === 'AbortError' ? 'Отправка отменена.' : 'Скопируйте заявку и отправьте мастеру вручную.'
      }
    }
    return
  }

  let request = 0
  async function loadTimes(first = false) {
    const id = ++request
    submit.disabled = true
    times.textContent = 'Загружаем расписание…'
    try {
      const response = await fetch('/api/slots?date=' + date.value)
      if (!response.ok) throw new Error()
      const { slots } = await response.json()
      if (id !== request || !form.isConnected) return
      if (!slots.length) {
        if (first && date.selectedIndex === 0) {
          date.selectedIndex = 1
          return loadTimes()
        }
        times.textContent = 'На этот день мест нет. Выберите другую дату.'
        return
      }
      const grid = document.createElement('div')
      grid.className = 'booking-grid'
      for (const slot of slots) {
        const label = document.createElement('label')
        const input = document.createElement('input')
        input.type = 'radio'
        input.name = 'time'
        input.value = slot
        input.required = true
        input.onchange = () => { error.textContent = '' }
        const text = document.createElement('span')
        text.textContent = slot
        label.append(input, text)
        grid.append(label)
      }
      times.replaceChildren(grid)
      submit.disabled = false
    } catch {
      if (id !== request) return
      const retry = document.createElement('button')
      retry.type = 'button'
      retry.textContent = 'Повторить'
      retry.onclick = () => loadTimes()
      times.replaceChildren('Не удалось загрузить расписание. ', retry)
    }
  }
  date.onchange = () => {
    error.textContent = ''
    loadTimes()
  }
  loadTimes(true)

  name.oninput = () => name.setCustomValidity('')
  phone.oninput = () => phone.setCustomValidity('')
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    if (!name.value.trim()) name.setCustomValidity('Введите ваше имя.')
    if (!/^[78]?\d{10}$/.test(phone.value.replace(/[() +\-]/g, ''))) {
      phone.setCustomValidity('Укажите 10 цифр номера после +7.')
    }
    if (!form.reportValidity()) return
    const data = Object.fromEntries(new FormData(form))
    data.service = serviceTitle()
    const visit = date.selectedOptions[0].text
    const fields = Array.from(form.elements)
    fields.forEach(field => { field.disabled = true })
    error.textContent = ''
    submit.textContent = 'Оформляем запись…'
    try {
      const response = await fetch('/api/book', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      })
      const result = await response.json()
      if (!form.isConnected) return
      if (response.ok && result.ok) {
        showModal('Вы записаны!', `
          <div class="booking-success">
            <strong></strong><span></span>
            <p>Москва, ул. Автозаводская, 23</p>
          </div>
          <button type="button" class="btn booking-done" data-close>Готово</button>
        `)
        const info = document.querySelector('#modal .booking-success')
        info.querySelector('strong').textContent = visit + ' в ' + data.time + ' МСК'
        info.querySelector('span').textContent = data.service
        document.querySelector('#modal .booking-done').focus()
        return
      }
      error.textContent = result.error || 'Не удалось оформить запись. Попробуйте ещё раз.'
      if (response.status === 409) {
        fields.forEach(field => { field.disabled = false })
        submit.textContent = 'Подтвердить запись'
        loadTimes()
        times.scrollIntoView({ block: 'center' })
        return
      }
    } catch {
      error.textContent = 'Не удалось получить подтверждение. Проверьте соединение и свяжитесь с центром.'
    }
    fields.forEach(field => { field.disabled = false })
    submit.textContent = 'Подтвердить запись'
  }
}
