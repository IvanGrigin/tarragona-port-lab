'use strict';
const portLang=(()=>{try{const l=localStorage.getItem('portlab.language.v2');return ['en','es','ru'].includes(l)?l:'es';}catch{return 'es';}})();
const PORT_T={
"Mismos viajes, dos carriles, doce puestos de carga y veinte plazas interiores. Enciende y apaga cada medida por separado y compara con la llegada por orden de presentación.":["Same trips, two lanes, twelve loading bays and twenty places inside. Switch each measure on and off and compare with first come, first served.", "Одни и те же рейсы, две полосы, двенадцать постов погрузки и двадцать мест внутри. Включайте и выключайте каждую меру отдельно и сравнивайте с живой очередью."],
"Trayecto desde origen (min)":["Drive from origin (min)", "Дорога из точки отправления (мин)"],
"Trayecto desde el aparcamiento (min)":["Drive from the parking (min)", "Дорога с парковки (мин)"],
"Medidas activas":["Measures switched on", "Включённые меры"],
"Acreditación previa":["Pre-accreditation", "Предварительная аккредитация"],
"Citas SEA":["SEA slots", "Слоты SEA"],
"Aparcamiento exterior":["External parking", "Парковка снаружи"],
"Aviso de salida":["Exit notice", "Уведомление о выезде"],
"¿Cuánto aporta cada medida?":["How much does each measure contribute?", "Что даёт каждая мера по отдельности?"],
"Calcular con 30 turnos distintos":["Calculate over 30 different shifts", "Посчитать на 30 разных сменах"],
"Calculando…":["Calculating…", "Считаем…"],
"El trayecto desde origen se sortea con ±15 min y desde el aparcamiento con ±2 min. Quien necesita parar después de cargar solo sale si hay plaza libre fuera; ese tiempo ocupa plaza y no cuenta como tiempo del viaje. El reloj empieza cuando el vehículo está listo, incluso si espera en origen o en el aparcamiento. La cola en puerta excluye ambas esperas y los vehículos en control. El rendimiento cuenta salidas en los primeros 180 minutos divididas por tres. La simulación sigue hasta la última salida.":["The drive from origin varies by ±15 min and from the parking by ±2 min. A driver who needs to stop after loading leaves only if a space outside is free; that time occupies a space and is not counted as trip time. The clock starts when the truck is ready, including waiting at origin or in the parking. The gate queue excludes both and trucks already being checked. Throughput is exits in the first 180 minutes divided by three. The run continues until the last truck leaves.", "Дорога из точки отправления варьируется на ±15 минут, с парковки на ±2. Кому после погрузки нужно постоять, выезжает только если снаружи есть место; это время занимает место и в время рейса не входит. Отсчёт идёт с момента, когда грузовик готов, включая ожидание у себя и на парковке. Очередь у КПП не включает их и машины на проверке. Пропускная способность - выезды за первые 180 минут, делённые на три. Прогон идёт до выезда последней машины."],
"Máximo de camiones esperando en total":["Most trucks waiting anywhere", "Максимум ждущих машин всего"],
"Variante":["Variant", "Вариант"],
"Tiempo medio, min":["Average time, min", "Среднее время, мин"],
"Cambio (mediana)":["Change (median)", "Изменение (медиана)"],
"Peor y mejor turno":["Worst and best shift", "Худшая и лучшая смена"],
"Espera p95, min":["Wait p95, min", "Ожидание p95, мин"],
"Espera en la puerta, min":["Wait at the gate, min", "Ожидание у КПП, мин"],
"Espera en la puerta":["Wait at the gate", "Ожидание у КПП"],
"Esperando en total":["Waiting in total", "Ждут всего"],
"Salidas en 3 h":["Exits in 3 h", "Выезды за 3 ч"],
"Nada":["Nothing", "Ничего"],
"Solo acreditación previa":["Pre-accreditation only", "Только аккредитация заранее"],
"Solo citas SEA":["SEA slots only", "Только слоты SEA"],
"SEA + aparcamiento":["SEA + parking", "SEA + парковка"],
"Solo aviso de salida":["Exit notice only", "Только уведомление о выезде"],
"Aviso + aparcamiento":["Notice + parking", "Уведомление + парковка"],
"Todo menos SEA":["Everything except SEA", "Всё, кроме SEA"],
"Todas las medidas":["All measures", "Все меры"],
"Medianas de 30 turnos con los mismos camiones en todas las variantes. Es una simulación con supuestos, no una medición.":["Medians over 30 shifts with the same trucks in every variant. A simulation with assumptions, not a measurement.", "Медианы по 30 сменам, машины во всех вариантах одни и те же. Это симуляция с допущениями, а не измерение."],
"Conductor":["Driver", "Водитель"],
"Ve en el móvil su pase, su franja y los avisos del puerto, por ejemplo cuándo salir del aparcamiento hacia el acceso.":["Sees the pass, the slot and messages from the port on a phone, for example when to leave the parking for the gate.", "Видит в телефоне пропуск, свой слот и сообщения порта, например когда выезжать с парковки к КПП."],
"Terminal":["Terminal", "Терминал"],
"Registra cuándo empieza y cuándo termina la carga de cada camión admitido.":["Records when loading starts and ends for every admitted truck.", "Отмечает, когда началась и когда закончилась погрузка каждой впущенной машины."],
"Cinco vistas del mismo viaje":["Five views of one trip", "Пять кабинетов, один рейс"],
"Abiertas para todos, sin código: cada visitante tiene su propio entorno de prueba, y con un enlace se abre el mismo en el móvil.":["Open to everyone, no code: each visitor gets their own sandbox, and a link opens the same one on a phone.", "Открыты для всех, без кода: у каждого посетителя своя песочница, и ссылкой можно открыть ту же на телефоне."],
"Acceso de camiones": [
"Truck access",
"Въезд грузовиков"
],
"Perfiles": [
"Roles",
"Кабинеты"
],
"Experimento": [
"Experiment",
"Эксперимент"
],
"Presentación ↗": [
"Slides ↗",
"Презентация ↗"
],
"PORT DE TARRAGONA　 /　 RETO 02": [
"PORT OF TARRAGONA　 /　 CHALLENGE 02",
"ПОРТ ТАРРАГОНЫ　 /　 ЗАДАНИЕ 02"
],
"Menos espera.": [
"Less waiting.",
"Меньше ожидания."
],
"Más camiones": [
"More trucks",
"Больше машин"
],
"en destino.": [
"through the port.",
"доезжает до конца."
],
"Desde la reserva hasta la salida, coordina el acceso de cada camión con el ritmo de la terminal.": [
"From booking to exit, we match each truck’s arrival to the pace of the terminal.",
"От брони до выезда: каждый грузовик приезжает в темпе терминала."
],
"Iniciar experimento　 ↓": [
"Run the experiment　 ↓",
"Запустить эксперимент　 ↓"
],
"Ver perfiles": [
"See the roles",
"Посмотреть кабинеты"
],
"Foto APT · CC BY-SA 4.0 ↗": [
"Photo APT · CC BY-SA 4.0 ↗",
"Фото APT · CC BY-SA 4.0 ↗"
],
"01　 /　 OPERACIÓN": [
"01　 /　 OPERATIONS",
"01　 /　 КАБИНЕТЫ"
],
"Tres vistas del mismo viaje": [
"Three views of one trip",
"Три кабинета, один рейс"
],
"Abrir cuenta ↗": [
"Open the account ↗",
"Открыть кабинет ↗"
],
"Captura de prueba": [
"Test account screenshot",
"Скриншот тестового кабинета"
],
"02　 /　 SIMULACIÓN": [
"02　 /　 SIMULATION",
"02　 /　 СИМУЛЯЦИЯ"
],
"¿Qué cambia en un turno?": [
"What changes in a shift?",
"Что меняется за смену?"
],
"Mismos viajes, dos carriles, doce puestos de carga y veinte plazas interiores. Compara la llegada por orden de presentación con la acreditación previa, las citas SEA y el aviso de salida.": [
"Same trips, two lanes, twelve loading bays and twenty places inside. Compare first come, first served with pre-accreditation, SEA slots and an exit notice.",
"Одни и те же рейсы, две полосы, двенадцать постов погрузки и двадцать мест внутри. Сравниваем живую очередь с предварительной аккредитацией, слотами SEA и уведомлением о выезде."
],
"Camiones": [
"Trucks",
"Грузовики"
],
"Semilla": [
"Seed",
"Seed"
],
"Plazas exteriores": [
"Outside parking spaces",
"Мест на парковке снаружи"
],
"Respuesta al aviso (%)": [
"Drivers who react to the notice (%)",
"Реагируют на уведомление (%)"
],
"▶　Ejecutar": [
"▶　Run",
"▶　Запустить"
],
"Evolución del turno": [
"The shift over time",
"Смена по минутам"
],
"Cola en puerta": [
"Queue at the gate",
"Очередь у КПП"
],
"Toda la espera previa": [
"All waiting before entry",
"Всё ожидание до въезда"
],
"Salidas acumuladas": [
"Cumulative exits",
"Выехали нарастающим итогом"
],
"Tiempo medio por grupo": [
"Average time by group",
"Среднее время по группам"
],
"Dentro del puerto": [
"Inside the port",
"Внутри порта"
],
"Actual simulado": [
"Today, simulated",
"Как сейчас (симуляция)"
],
"Con Port Lab": [
"With Port Lab",
"С Port Lab"
],
"▶ Reproducir": [
"▶ Play",
"▶ Воспроизвести"
],
"Cómo se calcula y qué falta validar": [
"How it is calculated and what still needs validation",
"Как считается и что ещё не проверено"
],
"Los datos públicos son agregados. El escenario actual aproxima la tramitación en puerta y el orden de llegada. Los tiempos, los recursos, la conducta y el tamaño del aparcamiento son hipótesis. La previsión orienta el turno, aquí mantenemos fijos los recursos.": [
"Public data is aggregated. The “today” scenario approximates gate processing and arrival order. Times, resources, driver behaviour and parking size are assumptions. Resources are held fixed here.",
"Открытые данные только агрегированные. Сценарий «как сейчас» приближённо описывает оформление у КПП и порядок прибытия. Времена, ресурсы, поведение водителей и размер парковки - допущения. Ресурсы здесь фиксированы."
],
"El reloj empieza cuando el vehículo está listo, incluso si espera en origen o en el aparcamiento. La cola en puerta excluye ambas esperas y los vehículos en control. El rendimiento cuenta salidas en los primeros 180 minutos divididas por tres. La simulación sigue hasta la última salida.": [
"The clock starts when the truck is ready, including waiting at origin or in the parking. The gate queue excludes both and trucks already being checked. Throughput is exits in the first 180 minutes divided by three. The run continues until the last truck leaves.",
"Время считается с момента, когда грузовик готов, включая ожидание в точке отправления и на парковке. Очередь у КПП не включает их и машины на проверке. Пропускная способность - выезды за первые 180 минут, делённые на три. Прогон идёт до выезда последней машины."
],
"Leer el modelo y el guion ↗": [
"Read the model and the script ↗",
"Модель и текст защиты ↗"
],
"03　 /　 SALIDA": [
"03　 /　 EXIT",
"03　 /　 ВЫЕЗД"
],
"¿Por qué sigue dentro?": [
"Why is the truck still inside?",
"Почему машина всё ещё внутри?"
],
"Al terminar la carga, avisamos al conductor. Si necesita esperar, le ofrecemos una plaza exterior disponible. Si está lleno, evitamos enviar más vehículos desde origen.": [
"When loading ends, we notify the driver. If they need to wait, we offer a space in the outside parking. If it is full, we stop sending more trucks from origin.",
"Погрузка закончилась - водителю приходит уведомление. Если нужно подождать, предлагаем место на парковке снаружи. Если она занята, новые машины из точки отправления не вызываем."
],
"El transportista puede aportar una justificación y solicitar revisión. Una corrección devuelve los puntos y la bonificación del viaje. Sin recargo automático.": [
"The carrier can give a reason and ask for a review. A correction restores the points and the trip bonus. No automatic surcharge.",
"Перевозчик может указать причину и попросить пересмотра. Если решение отменяют, баллы и бонус за рейс возвращаются. Автоматического списания денег нет."
],
"Revisión de una visita · Simulador": [
"Review of one visit · Simulator",
"Разбор одного визита · симулятор"
],
"Minutos extra tras el trayecto de salida": [
"Extra minutes beyond the normal drive out",
"Лишние минуты сверх обычного выезда"
],
"Motivo": [
"Reason",
"Причина"
],
"Permanencia voluntaria": [
"Stayed voluntarily",
"Остался по своей воле"
],
"Retraso de terminal": [
"Terminal delay",
"Задержка терминала"
],
"Control o seguridad": [
"Inspection or safety",
"Проверка или безопасность"
],
"Descanso obligatorio": [
"Mandatory rest",
"Обязательный отдых"
],
"Avería": [
"Breakdown",
"Поломка"
],
"Pendiente de aclaración": [
"Not yet clarified",
"Ещё выясняется"
],
"El responsable confirma el motivo": [
"The dispatcher confirms the reason",
"Диспетчер подтверждает причину"
],
"10 min de cortesía. Después, −5 puntos por cada 10 min iniciados, hasta −20 por visita.": [
"10 minutes of grace. Then −5 points per started 10 minutes, up to −20 per visit.",
"10 минут бесплатно. Дальше −5 баллов за каждые начатые 10 минут, максимум −20 за визит."
],
"Guion y modelo": [
"Script and model (ES)",
"Текст защиты (ES)"
],
"Previsión": [
"Forecast",
"Прогноз"
],
"Plan SEA": [
"SEA plan",
"План SEA"
],
"Simulador vial": [
"Road simulator",
"Симулятор дорог"
],
"Transportista": [
"Carrier",
"Перевозчик"
],
"Registra la flota, reserva una franja según la carga y entrega el pase al conductor tras la formación.": [
"Registers the fleet, books a slot for the cargo and hands the driver a pass after the safety induction.",
"Регистрирует машины, бронирует слот под груз и выдаёт водителю пропуск после инструктажа."
],
"Despachador": [
"Dispatcher",
"Диспетчер"
],
"Consulta la ocupación por terminal, las ausencias y los eventos de entrada y salida.": [
"Sees terminal load, no-shows and every entry and exit.",
"Видит загрузку терминалов, неявки, все въезды и выезды."
],
"Control de acceso": [
"Gate staff",
"Сотрудник КПП"
],
"Comprueba matrícula o pase y registra la entrada y la salida en el mismo puesto.": [
"Checks the plate or the pass and records entry and exit at the same desk.",
"Проверяет номер или пропуск и отмечает въезд и выезд на одном посту."
],
"Ver en ordenador": [
"Show desktop",
"Как на компьютере"
],
"Ver en móvil": [
"Show mobile",
"Как на телефоне"
],
" · ampliar captura": [
" · enlarge",
" · увеличить"
],
"Minutos por grupo de disponibilidad": [
"Minutes, by the time the truck was ready",
"Минуты по времени готовности машины"
],
"Camiones por minuto del turno": [
"Trucks, by minute of the shift",
"Грузовики по минутам смены"
],
"Cada pareja agrupa los mismos viajes disponibles en un intervalo de diez minutos. La altura indica el tiempo medio hasta salir.": [
"Each pair holds the same trips that became ready within ten minutes. Height is the average time until exit.",
"Каждая пара - одни и те же рейсы, готовые в одном десятиминутном интервале. Высота - среднее время до выезда."
],
"Actual: ": [
"Today: ",
"Сейчас: "
],
" camiones · Port Lab: ": [
" trucks · Port Lab: ",
" машин · Port Lab: "
],
" camiones. En el aparcamiento exterior: ": [
" trucks. In the outside parking: ",
" машин. На парковке снаружи: "
],
" · En origen: ": [
" · At origin: ",
" · В точке отправления: "
],
"Ⅱ Pausa": [
"Ⅱ Pause",
"Ⅱ Пауза"
],
"Resultado del turno completo · Semilla ": [
"Full shift result · Seed ",
"Итог всей смены · seed "
],
" viajes · ": [
" trips · ",
" рейсов · "
],
" plazas · ": [
" spaces · ",
" мест · "
],
" % de respuesta": [
" % react",
" % реагируют"
],
"Tiempo medio total": [
"Average total time",
"Среднее полное время"
],
"min": [
"min",
"мин"
],
"Cola máxima en puerta": [
"Longest queue at the gate",
"Максимальная очередь у КПП"
],
"camiones": [
"trucks",
"машин"
],
"Salidas en las primeras 3 h": [
"Exits in the first 3 h",
"Выезды за первые 3 часа"
],
"camiones/h": [
"trucks/h",
"машин/ч"
],
"Pico total antes del control: ": [
"Peak of all waiting before the gate: ",
"Пик всего ожидания до КПП: "
],
" camiones. Ocupación máxima del aparcamiento: ": [
" trucks. Peak parking use: ",
" машин. Максимум на парковке: "
],
" de ": [
" of ",
" из "
],
" viajes esperaron en origen por falta de plaza. La espera cuenta en el tiempo medio.": [
" trips waited at origin because the parking was full. That wait is included in the average time.",
" рейсов ждали в точке отправления, потому что парковка была занята. Это ожидание входит в среднее время."
],
"Indica de 0 a 1440 minutos.": [
"Enter 0 to 1440 minutes.",
"Укажите от 0 до 1440 минут."
],
"Matrícula de prueba · ": [
"Test plate · ",
"Тестовый номер · "
],
"/100 · Bonificación ": [
"/100 · Bonus ",
"/100 · бонус "
],
"conservada": [
"kept",
"сохранён"
],
"suspendida": [
"suspended",
"снят"
]
};
// Spanish is the source text; other languages are looked up by it.
const tr=s=>portLang==='es'||!PORT_T[s]?s:PORT_T[s][portLang==='en'?0:1];
document.documentElement.lang=portLang;
document.title='Tarragona Port Lab · '+tr('Acceso de camiones');
if(portLang!=='es'){
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n;(n=walk.nextNode());){
    const s=n.data.trim();
    if(PORT_T[s])n.data=n.data.replace(s,tr(s));
  }
}
{
  const box=document.createElement('span');
  box.style.cssText='display:flex;gap:4px';
  for(const l of ['es','en','ru']){
    const b=document.createElement('button');
    b.type='button';b.textContent=l.toUpperCase();
    b.style.cssText='min-width:44px;min-height:44px;padding:6px'+(l===portLang?';background:#092337;color:#fff':'');
    b.setAttribute('aria-pressed',l===portLang);
    b.onclick=()=>{try{localStorage.setItem('portlab.language.v2',l);}catch{}location.reload();};
    box.append(b);
  }
  document.querySelector('header nav').append(box);
}
