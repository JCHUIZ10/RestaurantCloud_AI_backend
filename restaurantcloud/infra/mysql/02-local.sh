#!/bin/sh
# Solo desarrollo local: pone a los usuarios de aurea-mysql.sql las claves del .env.
# En producción no se ejecuta: allí valen las claves que ya trae el script.
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
mysql -uroot <<SQL
ALTER USER 'rc_app'@'%' IDENTIFIED BY '${DB_APP_PASSWORD}';
ALTER USER 'analitica_app'@'%' IDENTIFIED BY '${ANALITICA_DB_APP_PASSWORD}';
ALTER USER 'pronostico_app'@'%' IDENTIFIED BY '${PRONOSTICO_DB_APP_PASSWORD}';
SQL
