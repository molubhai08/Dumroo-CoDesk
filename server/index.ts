import { app } from './app'
import { host, port } from './config'
const server = app.listen(port, host, () => console.log('CoDesk http://' + host + ':' + port))
process.on('SIGTERM', () => server.close())
import {gateway} from './realtime/gateway'
gateway(server)
