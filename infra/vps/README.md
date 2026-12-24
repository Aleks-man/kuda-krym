# Развёртывание на VPS

Production-стек запускает Caddy, Next.js, API, PostgreSQL и Redis отдельными
контейнерами. Наружу публикуются только порты 80 и 443. Образы приложения
собираются в GitHub Actions после проверок `main` и публикуются в GitHub Container
Registry, поэтому VPS не тратит память и CPU на сборку.

## До слияния в main

В GitHub откройте `Settings` → `Secrets and variables` → `Actions` и создайте
repository secret:

```text
NEXT_PUBLIC_YANDEX_MAPS_API_KEY
```

Значением должен быть ключ JavaScript API Яндекс Карт. Он встраивается в web-образ
при сборке: добавление ключа только в `.env` на VPS карту не включит. В кабинете
Яндекса разрешите домен `kudakrym.ru`.

## Проверка сервера

Убедитесь, что Amnezia или другой сервис не занимает TCP-порты 80 и 443:

```bash
sudo ss -tulpn
docker ps --format "table {{.Names}}\t{{.Ports}}"
```

UDP-порт 443 используется Caddy для HTTP/3. Если только UDP 443 занят VPN,
удалите из `compose.yaml` строку `443:443/udp`: обычный HTTPS продолжит работать
по TCP 443.

Для сервера с 2 ГБ RAM рекомендуется swap объёмом 2 ГБ. Сначала проверьте,
не настроен ли он уже:

```bash
swapon --show
free -h
```

## Первый запуск

Создайте закрытый каталог и скопируйте в него `compose.yaml`, `Caddyfile` и
`.env.example` из `infra/vps`:

```bash
sudo mkdir -p /opt/kuda-krym
sudo chown "$USER":"$USER" /opt/kuda-krym
cd /opt/kuda-krym
cp .env.example .env
chmod 600 .env
```

В `.env` замените оба шаблона пароля одним стойким паролем. В `DATABASE_URL`
пароль должен быть URL-кодирован. Укажите `IMAGE_TAG` равным полному SHA коммита
из `main`, для которого GitHub Actions успешно опубликовал образы. Ключ Яндекс
Карт хранится в `.env` для проверки общей production-конфигурации; в web-образ
его передаёт GitHub Actions.

Если пакеты GHCR закрытые, войдите с GitHub Personal Access Token, имеющим только
право `read:packages`:

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u Aleks-man --password-stdin
unset GHCR_TOKEN
```

Не сохраняйте токен в `.env` приложения. Проверьте конфигурацию и запустите стек:

```bash
docker compose config --quiet
docker compose pull
docker compose up -d
docker compose ps
```

Миграции запускаются автоматически перед API. Для новой пустой базы один раз
добавьте начальный каталог:

```bash
docker compose --profile tools run --rm seed
```

Повторять seed при обычных обновлениях нельзя: он может перезаписать production-
данные. После первого запуска проверьте сервисы:

```bash
docker compose ps
docker compose logs --tail=100 api web caddy
curl --fail --show-error https://kudakrym.ru/
```

## Обновление

Перед обновлением сохраните дамп базы, поменяйте `IMAGE_TAG` на новый успешный SHA
из `main` и выполните:

```bash
docker compose pull
docker compose up -d
docker compose ps
```

После проверки можно удалить только неиспользуемые образы:

```bash
docker image prune -f
```

Не используйте `docker system prune --volumes`: именованный том PostgreSQL
содержит production-данные.

## Резервная копия и откат

Пример логического бэкапа без установки PostgreSQL на хост:

```bash
mkdir -p backups
docker compose exec -T postgres pg_dump -U kuda_krym -d kuda_krym -Fc > "backups/kuda-krym-$(date +%F-%H%M).dump"
```

Копируйте бэкапы за пределы VPS: файл на том же диске не защищает от отказа
сервера. `docker compose down` не удаляет тома, но использовать `--volumes` в
production нельзя без отдельного подтверждения и проверенной резервной копии.

Для отката задайте `IMAGE_TAG` равным SHA предыдущего успешного коммита и снова
запустите Compose. Миграции Prisma откатываются только отдельной совместимой
миграцией; `prisma migrate reset` в production запрещён.

## Размер образов и свободное место

Образ миграций устанавливает зависимости только workspace базы данных и общих
контрактов. Он сохраняет Prisma CLI, tsx, схему, миграции и seed, но не включает
Next.js, исходники фронтенда и его изображения. CI проверяет сборку образа и
валидность схемы внутри него. Фактические размеры проверяйте после сборки:

```bash
sudo docker image ls ghcr.io/aleks-man/kuda-krym-migrator
sudo docker system df
df -h
df -i
```

Перед загрузкой новой версии проверяйте свободное место: Docker требуется место
не только для скачивания, но и для распаковки слоёв. На диске 20 ГБ старые образы
с тегами SHA могут быстро занять остаток. Обычный `docker image prune -f` их
не удаляет.

Скопируйте `infra/vps/cleanup-images.sh` в `/opt/kuda-krym/cleanup-images.sh`.
Запускайте его вручную вне деплоя и загрузки образов. Укажите два разных полных
SHA: текущую рабочую версию и предыдущую проверенную версию для отката.
Все три образа каждой сохраняемой версии должны уже присутствовать локально.

Сначала посмотрите план:

```bash
sudo bash /opt/kuda-krym/cleanup-images.sh CURRENT_SHA ROLLBACK_SHA
```

Замените CURRENT_SHA и ROLLBACK_SHA реальными значениями. Если список верный:

```bash
sudo bash /opt/kuda-krym/cleanup-images.sh CURRENT_SHA ROLLBACK_SHA --apply
sudo docker system df
df -h
```

Скрипт удаляет только старые SHA-теги трёх образов Куда.Крым. Он сохраняет образы
всех существующих контейнеров (включая остановленные), две указанные версии,
теги latest и образы других проектов. Не удаляет контейнеры, тома или кеш сборки
и не использует принудительное удаление. Поэтому занятое место может уменьшиться
не сразу или не на полный размер образа: слои могут использоваться другими тегами.

После успешного деплоя сохраняйте его SHA и предыдущий рабочий SHA для следующей
очистки. Автоматическая очистка подключается однократной установкой серверного скрипта,
описанной ниже.
Ротация контейнерных логов уже ограничена в Compose: до трёх файлов по 10 МБ
на сервис. Резервные копии PostgreSQL обслуживаются отдельно.

## Автоматическая очистка после деплоя

В репозитории хранится `infra/vps/deploy.sh`, соответствующий серверной команде
`/usr/local/sbin/kuda-krym-deploy`. После успешной проверки контейнеров, API и
публичного сайта он вызывает `/usr/local/sbin/kuda-krym-cleanup-images`.
Новая и предыдущая здоровая версии сохраняются; предыдущий SHA записывается
в `/opt/kuda-krym/.rollback-image-tag`. Повторный деплой того же SHA сохраняет
этот SHA отката. Если предыдущая версия неизвестна или не была healthy,
очистка пропускается. Ошибка очистки выдаёт предупреждение, не отменяя успешный
деплой. Блокировка `.deploy.lock` предотвращает параллельные запуски этого
скрипта. Ручную очистку и ручные Docker-обновления не запускайте во время деплоя.

Однократная установка после мержа, вне выполняющегося деплоя:

1. Передайте локальные файлы на сервер (PowerShell из корня проекта;
   замените SERVER_IP адресом VPS):

```powershell
scp infra/vps/deploy.sh alexandr@SERVER_IP:/tmp/kuda-krym-deploy-new.sh
scp infra/vps/cleanup-images.sh alexandr@SERVER_IP:/tmp/kuda-krym-cleanup-new.sh
scp infra/vps/backup-postgres.sh alexandr@SERVER_IP:/tmp/kuda-krym-backup-new.sh
scp infra/vps/kuda-krym-backup.service alexandr@SERVER_IP:/tmp/kuda-krym-backup.service
scp infra/vps/kuda-krym-backup.timer alexandr@SERVER_IP:/tmp/kuda-krym-backup.timer
```

2. На сервере проверьте синтаксис и установите файлы:

```bash
bash -n /tmp/kuda-krym-deploy-new.sh &&
bash -n /tmp/kuda-krym-cleanup-new.sh &&
bash -n /tmp/kuda-krym-backup-new.sh &&
sudo cp /usr/local/sbin/kuda-krym-deploy /usr/local/sbin/kuda-krym-deploy.backup-$(date +%Y%m%d-%H%M%S) &&
sudo install -o root -g root -m 750 /tmp/kuda-krym-cleanup-new.sh /usr/local/sbin/kuda-krym-cleanup-images &&
sudo install -o root -g root -m 750 /tmp/kuda-krym-backup-new.sh /usr/local/sbin/kuda-krym-backup-postgres &&
sudo install -o root -g root -m 644 /tmp/kuda-krym-backup.service /etc/systemd/system/kuda-krym-backup.service &&
sudo install -o root -g root -m 644 /tmp/kuda-krym-backup.timer /etc/systemd/system/kuda-krym-backup.timer &&
sudo install -o root -g root -m 750 /tmp/kuda-krym-deploy-new.sh /usr/local/sbin/kuda-krym-deploy
```

SSH-обёртку, sudoers и GitHub Secrets менять не нужно. Установите backup-скрипт до нового deploy-скрипта: без успешного бэкапа обновление
теперь остановится до миграций и изменения IMAGE_TAG. Установка не запускает
деплой и ничего не удаляет; автоматическая очистка начнёт работать со следующего
успешного деплоя. В его логе появятся `Removing ...` либо причина пропуска.

## Ежедневные бэкапы и проверка восстановления

После установки файлов выше включите расписание и сразу выполните один бэкап:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kuda-krym-backup.timer
sudo systemctl start kuda-krym-backup.service
sudo systemctl list-timers kuda-krym-backup.timer
sudo journalctl -u kuda-krym-backup.service -n 30 --no-pager
```

Таймер запускается ежедневно в 03:15 по времени сервера с задержкой до 15 минут.
Пропущенный запуск выполняется после включения сервера. Скрипт также запускается
перед миграциями каждого автодеплоя. Обе задачи используют одну блокировку.
Копия сначала пишется во временный файл; ошибка pg_dump, gzip или нехватка места
прерывает задачу, незавершённый файл удаляется. Успешные копии хранятся 14 дней в
/opt/kuda-krym/backups с доступом только владельцу. Старые копии удаляются только
после создания новой. Настройте уведомления о failed-задачах на VPS.

Внешнее хранилище в репозитории не задано. Настройте отдельное копирование этого
каталога на другой сервер или в объектное хранилище и проверьте его журнал;
локальная копия на VPS не защищает от отказа диска.

Проверяйте восстановление после изменения схемы и периодически. Следующий пример
работает только с отдельным временным контейнером, без сети, портов и production-
томов. Замените путь backup_file реальным файлом; для нестандартного пользователя
или имени БД замените kuda_krym соответствующими значениями. Это проверка
восстановления, не восстановление production:

```bash
(
  set -euo pipefail
  backup_file=/opt/kuda-krym/backups/REPLACE_WITH_REAL_BACKUP.sql.gz
  gzip -t "$backup_file"
  restore_container="kuda-krym-restore-check-$(date +%s)-$$"
  trap 'docker rm -f "$restore_container" >/dev/null 2>&1 || true' EXIT
  docker run -d --rm --network none --name "$restore_container" \
    -e POSTGRES_HOST_AUTH_METHOD=trust \
    -e POSTGRES_USER=kuda_krym -e POSTGRES_DB=kuda_krym postgres:17-alpine
  for attempt in {1..30}; do
    if docker exec "$restore_container" pg_isready -U kuda_krym -d kuda_krym; then break; fi
    sleep 2
  done
  docker exec "$restore_container" pg_isready -U kuda_krym -d kuda_krym
  gzip -dc "$backup_file" | docker exec -i "$restore_container" \
    psql -v ON_ERROR_STOP=1 -U kuda_krym -d kuda_krym
  docker exec "$restore_container" psql -v ON_ERROR_STOP=1 -U kuda_krym -d kuda_krym \
    -c 'SELECT COUNT(*) AS beaches FROM beaches;'
)
```

Проверьте не только завершение команды, но и наличие ожидаемых данных. Временный
контейнер удаляется при выходе, в том числе при ошибке восстановления.

## Проверка работающего прогноза

Workflow Production uptime каждые 15 минут проверяет главную, прогноз Симферополя
и погоду/море Ялты. Проверяется наличие отрисованного прогноза, доступность
измерений и возраст погодного/морского источника не более двух часов. Закрытые
health endpoints API при этом не публикуются наружу.

```powershell
$env:DEPLOYMENT_WEB_URL="https://kudakrym.ru"
npm run check:uptime
```

Проверка требует новой версии web с атрибутами доступности источников; запускайте
её после деплоя этой версии. Перед ошибкой workflow выполняет три попытки с интервалом пять секунд, чтобы
единичный сетевой сбой не создавал ложное оповещение. В GitHub включите уведомления Actions о failed workflows для своего
аккаунта и проверьте доставку: настройка почты не хранится в репозитории.
