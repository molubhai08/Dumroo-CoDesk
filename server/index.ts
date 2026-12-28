import { app } from './app'
import { port } from './config'
const server = app.listen(port, '127.0.0.1', () => console.log('CoDesk http://127.0.0.1:' + port))
process.on('SIGTERM', () => server.close())
import {gateway} from './realtime/gateway'
gateway(server)
