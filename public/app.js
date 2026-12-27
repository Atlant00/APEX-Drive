const services = [
  {
    name: 'Сезонная замена шин', unit: 'за 4 колеса',
    description: 'Снимем колёса, заменим шины на дисках, отбалансируем каждое колесо и установим обратно. Проверим давление и затяжку крепежа.',
    rates: [2400, 2600, 2800, 3200, 3600, 4000, 4400, 4800, 5400, 6000, 6600, 7200], suv: 600
  },
  {
    name: 'Балансировка', unit: 'за 4 колеса',
    description: 'Снимем колёса, очистим диски и проверим их на стенде. Устраним дисбаланс с помощью грузиков и установим колёса на автомобиль.',
    rates: [1200, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3200], suv: 400
  },
  {
    name: 'Ремонт шин', unit: 'за 1 колесо',
    description: 'Найдём место прокола и оценим состояние шины. В расчёт входит ремонт одного прокола в зоне протектора. Сложные повреждения оценим после осмотра.',
    rates: [600, 600, 650, 700, 750, 800, 900, 1000, 1100, 1200, 1300, 1400], suv: 100
  },
  {
    name: 'Хранение шин', unit: 'за 4 шины / 6 месяцев',
    description: 'При приёмке осмотрим и промаркируем шины, оформим договор. Сохраним комплект без дисков в сухом помещении до следующего сезона.',
    rates: [3000, 3000, 3200, 3200, 3600, 3600, 4000, 4000, 4400, 4400, 4800, 4800], suv: 0
  }
]
const $ = selector => document.querySelector(selector)
const arrow = '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>'
const rubles = n => new Intl.NumberFormat('ru-RU').format(n).replaceAll('\u00a0', ' ') + ' ₽'
const startPrice = i => 'от ' + rubles(services[i].rates[0])
const modal = $('#modal')
const select = $('#service')

function showModal(title, html) {
  $('#modal .content').innerHTML = '<h2 id="modal-title" tabindex="-1">' + title + '</h2>' + html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  $('#modal-title').focus({preventScroll:true})
}
function showService(i) {
  const item = services[i]
  showModal(item.name, `
    <img class="photo" src="public/assets/service-${i}.webp" alt="">
    <p>${item.description}</p>
    <div class="rate"><strong>${startPrice(i)}</strong><span>${item.unit}</span></div>
    <button class="btn" data-book="${i}">Записаться онлайн ${arrow}</button>
    <button class="link" data-estimate="${i}">Рассчитать стоимость ${arrow}</button>`)
}

services.forEach((service,i) => {
  select.add(new Option(service.name, i))
  $('.cards').insertAdjacentHTML('beforeend', `
  <button class="card" data-info="${i}">
    <img src="public/assets/service-${i}.webp" alt="">
    <span class="circle">${arrow}</span>
    <b>${service.name}</b><small>${startPrice(i)}</small>
  </button>`)
})

$('#prices').onclick = () => showModal('Прайс-лист', `
  <p>Выберите услугу, чтобы узнать состав работ и рассчитать цену для вашего автомобиля.</p>
  ${services.map((item, i) => `<button class="line" data-info="${i}"><span>${item.name}<small>${item.unit}</small></span><strong>${startPrice(i)}</strong>${arrow}</button>`).join('')}
  <button class="btn" data-book>Записаться онлайн ${arrow}</button>`)

let diameter = 16
let isSuv = false
let details = ''
for(let size = 13; size <= 24; size++) {
  $('#sizes').insertAdjacentHTML('beforeend', `<button data-size="${size}">R${size}</button>`)
}
function updatePrice(){
  const item = services[select.value]
  $('#car').hidden = !item.suv
  document.querySelectorAll('.choice button').forEach(button => {
    const active = button.dataset.size ? Number(button.dataset.size) === diameter :
      isSuv === (button === $('#car button:last-child'))
    button.classList.toggle('selected', active)
    button.setAttribute('aria-pressed', active)
  })
  const price = rubles(item.rates[diameter - 13] + (isSuv ? item.suv : 0))
  const category = isSuv ? 'Кроссовер / внедорожник' : 'Легковой'
  details = (item.suv ? category + ', ' : '') + 'R' + diameter + ' — ' + price + ' ' + item.unit
  $('.estimate-label').textContent = 'Стоимость ' + item.unit
  $('#total').textContent = price
  $('#included').textContent = item.description
}
select.onchange = updatePrice
$('#book-estimate').onclick = () => openBooking(Number(select.value),details)
updatePrice()

const toggle = $('.toggle')
function menu(open){
  toggle.setAttribute('aria-expanded', open)
  $('#menu').classList.toggle('visible',open)
}
document.addEventListener('keydown', e => {
  if(e.key === 'Escape') menu(false)
})
document.addEventListener('click', e => {
  const button = e.target.closest('button')
  if(button === toggle) return menu(!$('#menu').classList.contains('visible'))
  menu(false)
  if(e.target.matches('dialog')) {
    const rect = e.target.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) e.target.close()
  }
  if(!button) return
  const data = button.dataset
  if('close' in data) button.closest('dialog').close()
  if('policy' in data) $('#policy').showModal()
  if('book' in data) openBooking(Number(data.book))
  if('info' in data) showService(Number(data.info))
  if('estimate' in data){
    select.value = data.estimate
    updatePrice()
    modal.close()
    $('#calculator').scrollIntoView()
    select.focus({preventScroll:true})
  }
  if(data.size){
    diameter = Number(data.size)
    updatePrice()
  }
  if(button.closest('#car')){
    isSuv = button === $('#car button:last-child')
    updatePrice()
  }
})
function updateHours(){
  const hour = Number(new Intl.DateTimeFormat('ru-RU',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/Moscow'}).format(new Date()))
  const open = hour >= 9 && hour < 21
  $('#hours').textContent = open ? 'Открыто до 21:00' : 'Откроемся в 09:00'
  $('#hours').classList.toggle('closed', !open)
}
updateHours()
setInterval(updateHours,60000)
