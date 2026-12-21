import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { origins, verifyAccess } from './core';

let io: Server | null = null;

/** Each family has its own room. A socket joins only the room of the account its token belongs to. */
export function attachRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: origins } });
  io.use(async (socket, next) => {
    try {
      const user = await verifyAccess(socket.handshake.auth?.token);
      if (!user.parentId) throw new Error('not a parent');
      await socket.join(`parent:${user.parentId}`);
      next();
    } catch { next(new Error('UNAUTHENTICATED')); }
  });
}
export const emitToParent = (parentId: string, event: string, data: unknown) => void io?.to(`parent:${parentId}`).emit(event, data);
