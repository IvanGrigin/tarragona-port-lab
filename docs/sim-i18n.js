'use strict';

const PortLanguage=(()=>{
  // Each row is a stable source key, Spanish, English and Russian.
  const table=`
Centre de control · Tarragona~Centro de control · Tarragona~Control centre · Tarragona~Диспетчерская · Таррагона
Centre de control~Centro de control~Control centre~Диспетчерская
Models~Modelos~Models~Модели
Registre~Registro~Log~Журнал
Idioma~Idioma~Language~Язык
Navegació~Navegación~Navigation~Навигация
Torn d’operacions~Turno operativo~Operations shift~Операционная смена
Hora de simulació~Hora simulada~Simulation time~Время симуляции
Inicia el torn~Iniciar turno~Start shift~Начать смену
Pausa~Pausa~Pause~Пауза
Continua~Continuar~Resume~Продолжить
Torn acabat~Turno finalizado~Shift complete~Смена завершена
Velocitat~Velocidad~Speed~Скорость
Avança un minut~Avanzar un minuto~Advance one minute~Вперёд на минуту
Mapa i control de vehicles~Mapa y control de vehículos~Map and vehicle control~Карта и управление машинами
Mapa operatiu~Mapa operativo~Operations map~Оперативная карта
Ortofoto 2025 · ETRS89 / UTM 31N~Ortofoto 2025 · ETRS89 / UTM 31N~Orthophoto 2025 · ETRS89 / UTM 31N~Ортофото 2025 · ETRS89 / UTM 31N
en operació~en operación~active~активных
completats~completados~completed~завершено
en espera exterior~en espera exterior~staged outside~ждут на подходах
Controls del mapa~Controles del mapa~Map controls~Управление картой
Amplia el mapa~Acercar mapa~Zoom in~Приблизить
Allunya el mapa~Alejar mapa~Zoom out~Отдалить
Mostra tot el port~Mostrar todo el puerto~Fit the whole port~Весь порт
Detall vial~Detalle vial~Street detail~На уровень дороги
Talla una via~Cerrar una vía~Close a road~Перекрыть дорогу
Tria una via del mapa. Torna a clicar-la per reobrir-la.~Selecciona una vía. Vuelve a pulsarla para reabrirla.~Select a road. Select it again to reopen it.~Выбери дорогу. Повторное нажатие откроет её.
Mapa del Port de Tarragona amb vehicles simulats. Podeu seleccionar el vehicle amb el selector del tauler.~Mapa del puerto con vehículos simulados. Usa el selector de vehículos para elegir uno.~Map of the port with simulated vehicles. Use the vehicle selector to inspect a truck.~Карта порта с виртуальными машинами. Машину можно выбрать в списке.
Camió~Camión~Truck~Грузовик
Prioritari~Prioritario~Priority~Приоритетный
Tall~Cierre~Closure~Перекрытие
Control~Control~Gate~КПП
Control Eix · camions~Control Eix · camiones~Eix truck gate~КПП Eix · грузовики
Despatx~Despacho~Dispatch~Диспетчер
Vehicle i ràdio~Vehículo y radio~Vehicle and radio~Машина и связь
Cerca per identificador~Buscar por identificador~Find by vehicle ID~Поиск по номеру
Selecciona un vehicle~Seleccionar vehículo~Select a vehicle~Выбрать машину
Ordre~Orden~Order~Команда
Canvia la prioritat~Cambiar prioridad~Change priority~Изменить приоритет
Canvia el destí~Cambiar destino~Change destination~Изменить пункт назначения
Recalcula la ruta~Recalcular ruta~Recalculate route~Пересчитать маршрут
Atura a la cruïlla següent~Parar en el próximo cruce~Hold at the next junction~Остановить у следующего перекрёстка
Instrucció de ràdio~Instrucción de radio~Radio instruction~Инструкция по рации
Cancel·la el transport~Cancelar transporte~Cancel shipment~Отменить рейс
Latència (s)~Latencia (s)~Latency (s)~Задержка (с)
Prioritat 0–100~Prioridad 0–100~Priority 0–100~Приоритет 0–100
Prioritat~Prioridad~Priority~Приоритет
Nou destí~Nuevo destino~New destination~Новый пункт назначения
Nota per al conductor~Nota para el conductor~Note for the driver~Заметка водителю
opcional~opcional~optional~необязательно
Ex. Espera la confirmació del moll~Ej. Espera la confirmación del muelle~E.g. wait for quay confirmation~Например, дождись подтверждения причала
Envia l’ordre~Enviar orden~Send order~Отправить команду
Vent al torn~Viento / rachas · visibilidad~Wind / gusts · visibility~Ветер / порывы · видимость
Escenari i incidències~Escenario e incidentes~Scenario and incidents~Сценарий и события
Vent fort~Viento fuerte~High wind~Сильный ветер
Avaria de grua~Avería de grúa~Crane outage~Отказ крана
Retarda el vaixell~Retrasar buque~Delay vessel~Задержать судно
+ Camió urgent~+ Camión urgente~+ Urgent truck~+ Срочная машина
Recalcula el flux~Recalcular flujo~Replan traffic~Пересчитать поток
Estratègia~Estrategia~Strategy~Стратегия
Manual~Manual~Manual~Вручную
Ordre d’arribada~Orden de llegada~Arrival order~По прибытию
Prioritat local~Prioridad local~Local priority~Локальный приоритет
Coordinació~Coordinación~Coordination~Координация
Càrrega~Carga~Load~Нагрузка
Reinicia~Reiniciar~Reset~Сбросить
Recursos~Recursos~Resources~Ресурсы
Operacions i cues~Operaciones y colas~Operations and queues~Операции и очереди
Barres de treball sobre una finestra mòbil de 30 minuts. Estimacions condicionades a vent, avaries i cues actuals.~Barras de trabajo en una ventana móvil de 30 minutos. Las estimaciones dependen del viento, las averías y las colas.~Work bars show a rolling 30-minute window. Estimates depend on wind, outages and current queues.~Операции показаны в окне 30 минут. Расчёт учитывает ветер, отказы и текущие очереди.
Traçabilitat~Trazabilidad~Audit trail~Отслеживание
Registre d’esdeveniments~Registro de eventos~Event log~Журнал событий
Filtra el registre~Filtrar registro~Filter log~Фильтр журнала
Tots~Todos~All~Все
Ràdio~Radio~Radio~Связь
Trànsit~Tráfico~Traffic~Движение
Vent~Viento~Wind~Ветер
Operacions~Operaciones~Operations~Операции
Exporta JSON~Exportar JSON~Export JSON~Скачать JSON
Mateix torn · mateixes incidències~Mismo turno · mismas incidencias~Same shift · same incidents~Одна смена · одинаковые события
Compara estratègies~Comparar estrategias~Compare strategies~Сравнить стратегии
Executa les polítiques amb les mateixes arribades, vent i avaries. La columna del despatx reflecteix la teva sessió.~Ejecuta cada estrategia con las mismas llegadas, viento y averías. La columna de despacho muestra tu sesión.~Run each strategy with the same arrivals, wind and outages. The dispatch column shows your shift.~Запусти стратегии на одинаковых прибытиях, погоде и отказах. В последней колонке показана твоя смена.
Executa la comparació~Ejecutar comparación~Run comparison~Запустить сравнение
Executant tres torns…~Simulando tres turnos…~Simulating three shifts…~Моделируются три смены…
Tres torns de 120 min~Tres turnos de 120 min~Three 120-minute shifts~Три двухчасовые смены
Mètrica~Métrica~Metric~Показатель
Arribada~Llegada~Arrival~Прибытие
El teu torn~Tu turno~Your shift~Твоя смена
Models i fonts~Modelos y fuentes~Models and sources~Модели и источники
Les rutes utilitzen un graf dirigit i restriccions d’accés. El perfil de 10 000 vehicles distribueix els camions entre trams amb capacitat i cues exteriors.~Las rutas usan un grafo dirigido con restricciones de acceso. El perfil de 10 000 vehículos reparte los camiones entre tramos con capacidad y colas exteriores.~Routing uses a directed graph and access rules. The 10,000-vehicle profile spreads trucks between available road space and staging queues.~Маршруты строятся по направленному графу с ограничениями доступа. В режиме 10 000 машин грузовики занимают свободные участки и ждут на площадках у подходов.
El detall vial vectorial conserva la nitidesa. Les amplades de carril sense mesura publicada es modelen a 3,25 m.~El detalle vectorial conserva la nitidez. Si no se conoce el ancho del carril, se modela con 3,25 m.~Vector road detail stays sharp. Where lane widths are unavailable, the model uses 3.25 m.~Векторные дороги остаются чёткими. Если ширина полосы неизвестна, модель использует 3,25 м.
Models de validació~Modelos de validación~Validation models~Проверка моделей
Accessos oficials del port ↗~Accesos oficiales del puerto ↗~Official port access points ↗~Официальные въезды в порт ↗
Alertes de Telegram~Alertas de Telegram~Telegram alerts~Алерты Telegram
Connecta aquest torn al servidor Go per enviar alertes de Telegram.~Conecta este turno al servidor Go para enviar alertas de Telegram.~Link this shift on the Go server to send Telegram alerts.~Подключите эту смену на сервере Go для отправки алертов в Telegram.
Sessió connectada. Les incidències s’envien a Telegram.~Sesión conectada. Las incidencias se envían a Telegram.~Shift linked. Incident alerts are sent to Telegram.~Смена подключена. Алерты об инцидентах отправляются в Telegram.
Telegram està desactivat. La integració és només per enviar alertes.~Telegram está desactivado. La integración solo envía alertas.~Telegram is disabled. The integration only sends alerts.~Telegram выключен. Интеграция предназначена для отправки алертов.
Clau del despatx (sessió)~Clave de despacho (sesión)~Dispatch key (session)~Ключ диспетчерской (сессия)
Connecta el despatx~Conectar despacho~Connect dispatch~Подключить диспетчерскую
Prototip · Vehicle, càrrega, permisos de prova i recursos simulats.~Prototipo · Vehículos, carga, permisos y recursos simulados.~Prototype · Simulated trucks, cargo, permits and resources.~Прототип · машины, грузы, пропуска и ресурсы смоделированы.
Programat~Programado~Scheduled~Запланирован
En espera exterior~En espera exterior~Staged outside~На внешней площадке
En ruta~En ruta~En route~В пути
En cua~En cola~Queued~В очереди
En servei~En servicio~In service~Обслуживается
Aturat~Detenido~On hold~Остановлен
Ruta tallada~Ruta cortada~Route blocked~Маршрут заблокирован
Completat~Completado~Completed~Завершён
Cancel·lat~Cancelado~Cancelled~Отменён
Control d’entrada~Control de entrada~Entry control~Въездной контроль
Bàscula~Báscula~Weighbridge~Весовая
Operació al moll~Operación en muelle~Quay operation~Операция на причале
Control de sortida~Control de salida~Exit control~Выездной контроль
Contenidor estàndard~Contenedor estándar~Standard container~Стандартный контейнер
Mercaderia refrigerada~Mercancía refrigerada~Chilled cargo~Охлаждаемый груз
Cereal a granel~Cereal a granel~Bulk grain~Зерно навалом
Contenidor pendent d’inspecció~Contenedor pendiente de inspección~Container awaiting inspection~Контейнер на досмотр
Recanvis d’operació urgents~Repuestos operativos urgentes~Urgent operating spares~Срочные запчасти
PIF inspection area~Zona de inspección PIF~PIF inspection area~Зона досмотра PIF
Central quay yard~Patio del muelle central~Central quay yard~Площадка центрального причала
Navarra quay yard~Patio del muelle Navarra~Navarra quay yard~Площадка причала Navarra
Eix · entrada~Eix · entrada~Eix · entry~Eix · въезд
Control documental + bàscula~Documentación y báscula~Documents and weighbridge~Документы и весовая
Eix · sortida~Eix · salida~Eix · exit~Eix · выезд
en trànsit~en tránsito~in transit~в пути
rebuda · confirmació en trànsit~recibida · confirmación en tránsito~received · acknowledgement in transit~получена · подтверждение в пути
confirmada~confirmada~acknowledged~подтверждена
rebutjada · resposta en trànsit~rechazada · respuesta en tránsito~rejected · response in transit~отклонена · ответ в пути
rebutjada~rechazada~rejected~отклонена
Servei previst~Servicio previsto~Estimated service~Ожидаемое обслуживание
No es pot enviar l’ordre al vehicle seleccionat.~No se puede enviar la orden al vehículo seleccionado.~The order cannot be sent to that truck.~Команду нельзя отправить выбранной машине.
cua~cola~queued~в очереди
grup~grupo~cluster~группа
Vehicles actius al torn~Vehículos activos del turno~Vehicles released during shift~Машин в смене
Completats~Completados~Completed~Завершено
Espera mitjana (min, incl. oberts)~Espera media (min, incl. abiertos)~Mean wait (min, including open jobs)~Среднее ожидание (мин, включая активные)
Cua màxima~Cola máxima~Peak queue~Максимальная очередь
Urgents fora de termini~Urgentes fuera de plazo~Urgent jobs overdue~Просроченные срочные
Distància total (km)~Distancia total (km)~Total distance (km)~Общий пробег (км)
Hores-recurs indisponibles~Horas-recurso no disponibles~Unavailable resource-hours~Ресурсочасы простоя
Càlcul de rutes (ms)~Cálculo de rutas (ms)~Routing computation (ms)~Вычисление маршрутов (мс)
Comença el torn~Comienza el turno~Shift starts~Смена началась
Prova de càrrega~Prueba de carga~Load test~Нагрузочный тест
Missatge enviat~Mensaje enviado~Message sent~Команда отправлена
Missatge rebut~Mensaje recibido~Message received~Команда получена
Confirmació rebuda~Confirmación recibida~Acknowledgement received~Подтверждение получено
Nova ordre de transport~Nueva orden de transporte~New transport order~Новый рейс
Via tancada~Vía cerrada~Road closed~Дорога закрыта
Via oberta~Vía abierta~Road open~Дорога открыта
Via reoberta~Vía reabierta~Road reopened~Дорога открыта снова
Actualització de vent~Actualización del viento~Wind update~Ветер обновлён
Grua central fora de servei~Grúa central fuera de servicio~Central crane unavailable~Центральный кран отключён
Grua central restablerta~Grúa central restablecida~Central crane restored~Центральный кран восстановлен
Vaixell endarrerit~Buque retrasado~Vessel delayed~Судно задержано
Ruta recuperada~Ruta recuperada~Route restored~Маршрут восстановлен
Cap ruta disponible~Sin ruta disponible~No route available~Нет доступного маршрута
Entrada a la cua~Entrada en cola~Entered queue~Поставлен в очередь
Ordre cancel·lada~Orden cancelada~Order cancelled~Рейс отменён
Operació completada~Operación completada~Operation completed~Операция завершена
Transport completat~Transporte completado~Transport completed~Рейс завершён
Operació iniciada~Operación iniciada~Operation started~Операция начата
Vehicle activat~Vehículo activado~Vehicle released~Машина выпущена
Conductor~Conductor~Driver~Водитель
Conversa amb el conductor~Chat con el conductor~Driver conversation~Связь с водителем
Escriu al conductor~Escribe al conductor~Write to the driver~Написать водителю
Envia missatge~Enviar mensaje~Send message~Отправить сообщение
Encara no hi ha missatges amb aquest vehicle.~Aún no hay mensajes con este vehículo.~No messages with this truck yet.~Сообщений с этой машиной пока нет.
Entès. Ordre rebuda.~Entendido. Orden recibida.~Copy. Order received.~Принято. Команда получена.
No puc executar aquesta ordre.~No puedo ejecutar esta orden.~I cannot carry out that order.~Не могу выполнить эту команду.
He rebut el teu missatge.~He recibido tu mensaje.~I received your message.~Сообщение получил.
El vehicle seleccionat mostra la ruta, la càrrega i la conversa amb el conductor.~El vehículo seleccionado muestra la ruta, la carga y el chat con el conductor.~Selecting a truck highlights its route and opens the cargo manifest and driver conversation.~Выбор машины выделяет маршрут и открывает сведения о грузе и переписку с водителем.
Centra el vehicle~Centrar vehículo~Focus truck~Центрировать машину
Mapa: arrossega per moure’t; zoom amb Ctrl/⌘ + roda, pessic o +/−. Al mòbil, dos dits.~Mapa: arrastra para moverte; zoom con Ctrl/⌘ + rueda, pellizco o +/−. En el móvil, dos dedos.~Map: drag to pan; zoom with Ctrl/⌘ + scroll, pinch or +/−. On a phone, use two fingers.~Карта: перетаскивай мышью; масштаб — Ctrl/⌘ + колесо, щипок или +/−. На телефоне — двумя пальцами.
Per fer zoom: Ctrl o ⌘ + roda, pessic o botons +/−.~Para hacer zoom: Ctrl o ⌘ + rueda, pellizco o botones +/−.~To zoom: Ctrl or ⌘ + scroll, pinch, or the +/− buttons.~Масштаб: Ctrl или ⌘ + колесо, щипок или кнопки +/−.
Fes servir dos dits per moure el mapa.~Usa dos dedos para mover el mapa.~Use two fingers to move the map.~Двигай карту двумя пальцами.
Detall vectorial · metres~Detalle vectorial · metros~Vector detail · metres~Векторные дороги · метры
Recepció prevista~Recepción prevista~Expected delivery~Ожидаемая доставка
Recepció prevista a Navarra~Recepción prevista en Navarra~Expected at Navarra~Ожидается в Navarra
entrada d’escenari~entrada del escenario~scenario input~ввод сценария
Moll central~Muelle central~Central quay~Центральный причал
recurs simulat~recurso simulado~simulated resource~смоделированный ресурс
min d’espera~min de espera~min waiting~мин ожидания
Sortida de l’espera a la cruïlla~Fin de espera en el cruce~Hold released at junction~Ожидание у перекрёстка завершено
El vehicle espera abans del tram~El vehículo espera antes del tramo~Truck is waiting before entering the link~Машина ждёт перед участком
Vehicle retirat de la simulació~Vehículo retirado de la simulación~Truck removed from the simulation~Машина выведена из симуляции
Canvi de xarxa~Cambio en la red~Road network change~Изменение дорожной сети
Restriccions de vent~Restricciones de viento~Wind restrictions~Ограничения из-за ветра
Reequilibri de molles~Redistribución entre muelles~Quay workload redistribution~Перераспределение нагрузки причалов
Ordre del despatx~Orden del despacho~Dispatcher order~Команда диспетчера
vehicles preposicionats~vehículos preposicionados~trucks placed on mapped links~машин размещено на дорогах

Reptes~Retos~Challenges~Направления
Treballadors~Personal~Crew~Сотрудники
Terminal de carbó~Terminal de carbón~Coal terminal~Угольный терминал
Alternatives de terminal~Alternativas de terminal~Terminal alternatives~Варианты терминалов
Envia un nou càlcul de ruta~Solicita recalcular rutas~Request route recalculation~Запросить пересчёт маршрутов
Edita l’escenari~Editar escenario~Scenario editor~Редактор сценария
Configura arribades, incidències, prioritats i tarifes simulades. Aplicar reinicia el torn.~Configura llegadas, incidentes, prioridades y tarifas simuladas. Aplicar reinicia el turno.~Configure arrivals, incidents, priorities and simulated rates. Applying resets the shift.~Настройте прибытия, инциденты, приоритеты и условные тарифы. Применение перезапускает смену.
Escenari JSON~Escenario JSON~Scenario JSON~Сценарий JSON
Aplica l’escenari~Aplicar escenario~Apply scenario~Применить сценарий
Carrega l’escenari actual~Cargar escenario actual~Load current scenario~Загрузить текущий сценарий
Escenari aplicat.~Escenario aplicado.~Scenario applied.~Сценарий применён.
Escenari no vàlid.~Escenario no válido.~Invalid scenario.~Сценарий не прошёл проверку.
Congela el torn en aquest instant. Totes les estratègies reben les mateixes demandes i incidències. Només la teva columna repeteix les ordres manuals.~Congela el turno en este instante. Las estrategias reciben la misma demanda e incidencias. Solo tu columna repite las órdenes manuales.~Freeze the shift at this point. All strategies receive the same demand and incidents. Only your column replays manual orders.~Фиксирует смену в текущий момент. У стратегий одинаковые заявки и инциденты. Ручные команды повторяются только в вашей колонке.
Desglossament per vehicle~Resumen por vehículo~Vehicle breakdown~Разбор по машинам
Resultats per categoria~Resultados por categoría~Results by category~Результаты по категориям
Incompatible cargo~Carga incompatible~Incompatible cargo~Несовместимый груз
No road path~Sin ruta vial~No road path~Нет маршрута
No exit path~Sin ruta de salida~No exit path~Нет маршрута до выезда
Resource closed~Recurso cerrado~Resource closed~Ресурс закрыт
Final~Fin~Completion~Завершение
Sense estimació per a aquesta fase.~Sin estimación para esta fase.~No estimate for this stage.~На этом этапе оценка недоступна.
Pendent al tall~Pendientes al corte~Open at cutoff~Открытые на момент среза
Cancel·lats~Cancelados~Cancelled~Отменено
Dins termini~Dentro del plazo~On time~В срок
Fora de termini~Fuera de plazo~Overdue~Просрочено
Prioritaris fora de termini~Prioritarios fuera de plazo~Priority jobs overdue~Приоритетные с просрочкой
Retard acumulat (min)~Retraso acumulado (min)~Cumulative lateness (min)~Суммарная просрочка (мин)
P50 / P95 / màx. espera (min)~P50 / P95 / espera máx. (min)~P50 / P95 / max wait (min)~Медиана / P95 / максимум ожидания (мин)
Reassignacions~Reasignaciones~Reassignments~Переназначения
Cost simulat (€)~Coste simulado (€)~Simulated cost (€)~Условные затраты (€)
Final de drenatge~Fin de trabajos pendientes~Backlog clearance~Окончание разбора очереди
Vehicle~Vehículo~Vehicle~Машина
FIFO (km)~FIFO (km)~FIFO (km)~FIFO (км)
Coordinació (km)~Coordinación (km)~Coordination (km)~Координация (км)
Decisió~Decisión~Decision~Решение
Categoria~Categoría~Category~Категория
Tall de la comparació~Corte de comparación~Comparison cutoff~Момент сравнения
Executant quatre repeticions…~Ejecutando cuatro repeticiones…~Running four replays…~Воспроизводятся четыре прогона…
Nivell d’alerta~Nivel de alerta~Alert level~Уровень тревоги
Actualització meteorològica~Actualización meteorológica~Weather update~Обновление погоды
Previsió anunciada~Previsión anunciada~Forecast announced~Объявлен прогноз
verd~verde~green~зелёный
groc~amarillo~yellow~жёлтый
taronja~naranja~orange~оранжевый
vermell~rojo~red~красный
recuperació~recuperación~recovery~восстановление
Ràfegues~Rachas~Gusts~Порывы
Boira~Niebla~Fog~Туман
Anuncia previsió~Anunciar previsión~Announce forecast~Объявить прогноз
Previsió per recurs~Previsión por recurso~Forecast by resource~Прогноз по ресурсам
Recurs~Recurso~Resource~Ресурс
Ara~Ahora~Now~Сейчас
Conductors atesos al centre d’acreditació (D)~Conductores atendidos en el centro de acreditación (D)~Drivers served at the accreditation centre (D)~Водителей обслужено в центре аккредитации (D)
Temps al centre d’acreditació, mitjana (min)~Tiempo en el centro de acreditación, media (min)~Time at the accreditation centre, mean (min)~Время в центре аккредитации, среднее (мин)
Contenidor o càrrega general~Contenedor o carga general~Container or general cargo~Контейнер или генеральный груз
Farina de soja i oleaginoses~Harina de soja y oleaginosas~Soybean and oilseed meal~Соевый и масличный шрот
Oli vegetal~Aceite vegetal~Vegetable oil~Растительное масло
Fruita i peribles~Fruta y perecederos~Fruit and perishables~Фрукты и скоропортящиеся
Càrrega pendent d’inspecció PIF~Carga pendiente de inspección PIF~Cargo pending PIF inspection~Груз, ожидающий досмотра PIF
Portacontenidors o lona~Portacontenedores o lona~Container chassis or curtainsider~Контейнеровоз или тентовый
Bolquet~Volquete~Tipper~Самосвал
Cisterna~Cisterna~Tanker~Цистерна
Frigorífic~Frigorífico~Reefer~Рефрижератор
Portacontenidors~Portacontenedores~Container chassis~Контейнеровоз
Furgoneta o rígid~Furgoneta o rígido~Van or rigid truck~Фургон или одиночный грузовик
Moll de Castella · agroalimentari~Muelle de Castilla · agroalimentario~Moll de Castella · agri-food~Причал Кастелья · агропродукция
Moll de Castella~Muelle de Castilla~Moll de Castella~Причал Кастелья
agroalimentari~agroalimentario~agri-food~агропродукция
Moll d’Aragó i Navarra · agroalimentari i granel~Muelles de Aragón y Navarra · agroalimentario y granel~Moll d’Aragó and Navarra · agri-food and bulk~Причалы Араго и Наварра · агропродукция и навалочные грузы
Moll d’Aragó i Navarra~Muelles de Aragón y Navarra~Moll d’Aragó and Navarra~Причалы Араго и Наварра
agroalimentari i granel~agroalimentario y granel~agri-food and bulk~агропродукция и навалочные грузы
Punt d’inspecció fronterera (PIF)~Puesto de inspección fronteriza (PIF)~Border inspection post (PIF)~Пункт пограничного досмотра (PIF)
Centre d’acreditació (D)~Centro de acreditación (D)~Accreditation centre (D)~Центр аккредитации (D)
posició aproximada~posición aproximada~approximate position~примерное положение
Prototip de passi digital~Prototipo de pase digital~Digital pass prototype~Прототип цифрового пропуска
Repte 2 · Acreditació~Reto 2 · Acreditación~Challenge 2 · Accreditation~Задание 2 · Аккредитация
Accés i acreditació prèvia~Acceso y acreditación previa~Access and pre-arrival accreditation~Въезд и аккредитация до приезда
Compara la cua al control d’entrada sense acreditació prèvia i amb la proporció escollida. Mateix torn, mateixos camions i incidències.~Compara la cola del control de entrada sin acreditación previa y con la proporción elegida. Mismo turno, mismos camiones e incidencias.~Compare the entry-gate queue without pre-arrival accreditation and with the chosen share. Same shift, trucks and incidents.~Сравнение очереди на въездном КПП без аккредитации до приезда и с выбранной долей. Та же смена, те же машины и происшествия.
Conductors ocasionals sense targeta~Conductores ocasionales sin tarjeta~Occasional drivers without a port card~Разовые водители без карты порта
Acreditats abans d’arribar~Acreditados antes de llegar~Accredited before arrival~С допуском до приезда
Compara l’accés~Comparar acceso~Compare access~Сравнить въезд
Aplica al torn~Aplicar al turno~Apply to the shift~Применить к смене
Temps suposats, sense dades mesurades del port: targeta 47 s al carril; ocasional sense acreditació 47 + 60 s al carril i 420 s al centre d’acreditació (D); acreditació digital amb lectura de matrícula 20 s.~Tiempos supuestos, sin datos medidos del puerto: tarjeta 47 s en el carril; ocasional sin acreditación 47 + 60 s en el carril y 420 s en el centro de acreditación (D); acreditación digital con lectura de matrícula 20 s.~Assumed times, no measured port data: card holder 47 s at the lane; occasional driver without accreditation 47 + 60 s at the lane and 420 s at the accreditation centre (D); digital accreditation with plate recognition 20 s.~Время — допущения, замеров порта нет: с картой 47 с на полосе; разовый водитель без аккредитации 47 + 60 с на полосе и 420 с в центре аккредитации (D); цифровой допуск с распознаванием номера 20 с.
Sense acreditació prèvia~Sin acreditación previa~No pre-arrival accreditation~Без аккредитации до приезда
Espera al control d’entrada, mitjana (min)~Espera en el control de entrada, media (min)~Entry gate wait, mean (min)~Ожидание на въездном КПП, среднее (мин)
Espera al control d’entrada, P95 / màx. (min)~Espera en el control de entrada, P95 / máx. (min)~Entry gate wait, P95 / max (min)~Ожидание на въездном КПП, P95 / макс. (мин)
Cua màxima al control d’entrada~Cola máxima en el control de entrada~Peak entry gate queue~Пиковая очередь на въездном КПП
Targeta / ocasional / digital~Tarjeta / ocasional / digital~Card / occasional / digital~Карта / разовые / цифровой допуск
Control d’entrada tancat~Control de entrada cerrado~Entry gate closed~Въездной КПП закрыт
Control de sortida tancat~Control de salida cerrado~Exit gate closed~Выездной КПП закрыт
Risc màxim de retard~Riesgo máximo de retraso~Maximum late risk~Допустимый риск опоздания
Recomanat dins del risc~Recomendado dentro del riesgo~Recommended within risk~Рекомендован в пределах риска
El menys arriscat~El menos arriesgado~Lowest risk~Наименьший риск
Mitjana~Media~Mean~Среднее
Risc de retard~Riesgo de retraso~Late risk~Риск опоздания
Gasoil estimat (L)~Gasóleo estimado (L)~Estimated diesel (L)~Оценка дизеля (л)
CO₂ estimat (kg)~CO₂ estimado (kg)~Estimated CO₂ (kg)~Оценка CO₂ (кг)
Hores al ralentí~Horas al ralentí~Idling hours~Часы на холостом ходу
Risc: 400 mostres amb soroll log-normal (trajecte 15 %, espera 35 %, servei 20 %). Gasoil: 0,32 L/km + 0,012 L/km per tona sobre 20 t, 2,5 L/h al ralentí; CO₂ 2,68 kg/L. Supòsits de demostració.~Riesgo: 400 muestras con ruido log-normal (trayecto 15 %, espera 35 %, servicio 20 %). Gasóleo: 0,32 L/km + 0,012 L/km por tonelada sobre 20 t, 2,5 L/h al ralentí; CO₂ 2,68 kg/L. Supuestos de demostración.~Risk: 400 samples with log-normal noise (travel 15 %, waiting 35 %, service 20 %). Diesel: 0.32 L/km + 0.012 L/km per tonne above 20 t, 2.5 L/h idling; CO₂ 2.68 kg/L. Demonstration assumptions.~Риск: 400 сэмплов с логнормальным шумом (дорога 15 %, ожидание 35 %, обслуживание 20 %). Дизель: 0,32 л/км + 0,012 л/км на тонну сверх 20 т, 2,5 л/ч на холостом ходу; CO₂ 2,68 кг/л. Допущения для демонстрации.
Escenari contrafactual~Escenario contrafactual~Counterfactual scenario~Контрфактический сценарий
Impacte de les incidències~Impacto de las incidencias~Incident impact~Последствия происшествий
Per a cada incidència, el torn es repeteix sense ella fins al mateix tall, amb la mateixa estratègia i totes les altres incidències. La diferència és l’efecte simulat d’aquella incidència.~Para cada incidencia, el turno se repite sin ella hasta el mismo corte, con la misma estrategia y todas las demás incidencias. La diferencia es el efecto simulado de esa incidencia.~Each incident is removed in turn and the shift is replayed to the same cutoff with the same policy and every other incident. The difference is that incident's simulated effect.~Каждое происшествие по очереди убирается, и смена прогоняется заново до того же момента с той же стратегией и всеми остальными происшествиями. Разница показывает смоделированный эффект этого происшествия.
Calcula l’impacte~Calcular impacto~Compute impact~Рассчитать последствия
Incidència~Incidencia~Incident~Происшествие
Completats~Completados~Completed~Завершено
Espera mitjana (min)~Espera media (min)~Mean wait (min)~Среднее ожидание (мин)
Hores de recurs perdudes~Horas de recurso perdidas~Resource hours lost~Потеряно часов ресурсов
Pic de demanda~Pico de demanda~Demand surge~Всплеск заявок
Sense incidències fins al tall.~Sin incidencias hasta el corte.~No incidents before the cutoff.~До этого момента происшествий не было.
+30 min~+30 min~+30 min~+30 мин
+1 h~+1 h~+1 h~+1 ч
+3 h~+3 h~+3 h~+3 ч
Llindars de demostració. Vermell: capacitat zero. Taronja: meitat. Recuperació: 10 min de represa. Només es fa servir la previsió ja anunciada.~Umbrales de demostración. Rojo: capacidad cero. Naranja: mitad. Recuperación: 10 min de rearranque. Solo se usa la previsión ya anunciada.~Demonstration thresholds. Red: zero capacity. Orange: half. Recovery: 10 min restart. Only forecasts already announced are used.~Пороги заданы для демонстрации. Красный: работа остановлена. Оранжевый: половина мощности. Восстановление: 10 минут на перезапуск. Используется только уже объявленный прогноз.

`;
  const codes=['source','es','en','ru'];
  const dict=new Map(table.trim().split('\n').map(line=>{const parts=line.split('~');return [parts[0],parts];}));
  let lang='en';
  try{lang=localStorage.getItem('portlab.language.v2')||'en';}catch{}
  if(!['es','en','ru'].includes(lang))lang='en';
  const english=new Map([...dict.entries()].map(([key,row])=>[row[2],key]));
  const original=[];
  const attrs=[];
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n; (n=walker.nextNode());){
    const value=n.nodeValue.trim();
    const key=dict.has(value)?value:english.get(value);
    if(key)original.push([n,key,n.nodeValue,value]);
  }
  for(const node of document.querySelectorAll('[aria-label],[placeholder]')){
    for(const attr of ['aria-label','placeholder']){
      const value=node.getAttribute(attr),key=dict.has(value)?value:english.get(value);if(key)attrs.push([node,attr,key]);
    }
  }
  function text(key){return dict.get(key)?.[codes.indexOf(lang)]||key;}
  function apply(next){
    if(['es','en','ru'].includes(next))lang=next;
    document.documentElement.lang=lang;
    document.title='Tarragona Port Lab | '+text('Centre de control');
    for(const [node,key,raw,source] of original)node.nodeValue=raw.replace(source,text(key));
    for(const [node,attr,key] of attrs)node.setAttribute(attr,text(key));
    try{localStorage.setItem('portlab.language.v2',lang);}catch{}
  }
  function detail(value){
    const tokens=new Map([
      ['manual','Manual'],['baseline','Ordre d’arribada'],['independent','Prioritat local'],['joint','Coordinació'],
      ['Web','Despatx'],['Dispatch','Despatx'],['Driver','Conductor'],
      ['priority','Canvia la prioritat'],['redirect','Canvia el destí'],['reroute','Recalcula la ruta'],
      ['hold','Atura a la cruïlla següent'],['resume','Continua'],['message','Instrucció de ràdio'],['cancel','Cancel·la el transport'],
      ['applied','rebuda · confirmació en trànsit'],['acknowledged','confirmada'],['rejected','rebutjada'],['declined','rebutjada'],
      ['west','Punt d’inspecció fronterera (PIF)'],['central','Moll de Castella · agroalimentari'],['navarra','Moll d’Aragó i Navarra · agroalimentari i granel']
    ]);
    return value.split(' · ').map(part=>{
      const at=part.match(/^recepció (.+)$/);
      if(at)return text('Recepció prevista')+' '+at[1];
      const navarra=part.match(/^Recepció a Navarra a les (.+)$/);
      if(navarra)return text('Recepció prevista a Navarra')+' '+navarra[1];
      if(part.endsWith('min d’espera'))return part.replace('min d’espera',text('min d’espera'));
      return text(tokens.get(part)||part);
    }).join(' · ');
  }
  apply(lang);
  return {text,detail,apply,current:()=>lang};
})();
