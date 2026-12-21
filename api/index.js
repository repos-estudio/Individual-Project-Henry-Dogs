//                       _oo0oo_
//                      o8888888o
//                      88" . "88
//                      (| -_- |)
//                      0\  =  /0
//                    ___/`---'\___
//                  .' \\|     |// '.
//                 / \\|||  :  |||// \
//                / _||||| -:- |||||- \
//               |   | \\\  -  /// |   |
//               | \_|  ''\---/''  |_/ |
//               \  .-\__  '-'  ___/-. /
//             ___'. .'  /--.--\  `. .'___
//          ."" '<  `.___\_<|>_/___.' >' "".
//         | | :  `- \`.;`\ _ /`;.`/ - ` : | |
//         \  \ `_.   \_ __\ /__ _/   .-` /  /
//     =====`-.____`.___ \_____/___.-`___.-'=====
//                       `=---='
//     ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
const server = require("./src/app.js");
const { syncDatabase } = require("./src/db.js");

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || "0.0.0.0";

if (require.main === module) {
  syncDatabase()
    .then(() => {
      server.listen(PORT, HOST, () => {
        console.log(`Servidor escuchando en ${HOST}:${PORT}`); // eslint-disable-line no-console
      });
    })
    .catch((error) => {
      console.error("No se pudo conectar con la base de datos:", error);
      process.exit(1);
    });
}

module.exports = server;
