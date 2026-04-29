"use strict";
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisService = void 0;
const common_1 = require("@nestjs/common");
const redis_1 = require("redis");
const crypto_1 = require("crypto");
let RedisService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var RedisService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RedisService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        client;
        subscriber;
        async onModuleInit() {
            const url = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
            this.client = (0, redis_1.createClient)({ url });
            this.subscriber = this.client.duplicate();
            await this.client.connect();
            await this.subscriber.connect();
        }
        buildSessionKey(token) {
            return `session:${token}`;
        }
        async createSession(user) {
            const sessionToken = `sess_${(0, crypto_1.randomBytes)(18).toString("hex")}`;
            const key = this.buildSessionKey(sessionToken);
            await this.client.hSet(key, {
                userId: user.id,
                username: user.username,
                createdAt: user.createdAt,
            });
            await this.client.expire(key, 24 * 60 * 60);
            return sessionToken;
        }
        async getSessionUser(token) {
            const key = this.buildSessionKey(token);
            const result = await this.client.hGetAll(key);
            if (!result || Object.keys(result).length === 0) {
                return null;
            }
            return {
                id: result.userId,
                username: result.username,
                createdAt: result.createdAt,
            };
        }
        async deleteSession(token) {
            await this.client.del(this.buildSessionKey(token));
        }
        buildSocketKey(socketId) {
            return `socket:${socketId}`;
        }
        buildRoomMembersSet(roomId) {
            return `room:${roomId}:active_users`;
        }
        buildRoomMemberCountHash(roomId) {
            return `room:${roomId}:user_counts`;
        }
        async addRoomConnection(roomId, username, socketId) {
            const socketKey = this.buildSocketKey(socketId);
            await this.client.hSet(socketKey, { roomId, username });
            await this.client.expire(socketKey, 24 * 60 * 60);
            await this.client.hIncrBy(this.buildRoomMemberCountHash(roomId), username, 1);
            await this.client.sAdd(this.buildRoomMembersSet(roomId), username);
        }
        async removeRoomConnection(socketId) {
            const socketKey = this.buildSocketKey(socketId);
            const meta = await this.client.hGetAll(socketKey);
            if (!meta || !meta.roomId || !meta.username) {
                return null;
            }
            const roomId = meta.roomId;
            const username = meta.username;
            const countHash = this.buildRoomMemberCountHash(roomId);
            const currentCount = Number(await this.client.hIncrBy(countHash, username, -1));
            if (currentCount <= 0) {
                await this.client.hDel(countHash, username);
                await this.client.sRem(this.buildRoomMembersSet(roomId), username);
            }
            await this.client.del(socketKey);
            return { roomId, username };
        }
        async getRoomActiveUsers(roomId) {
            return await this.client.sMembers(this.buildRoomMembersSet(roomId));
        }
        async cleanupRoom(roomId) {
            await this.client.del(this.buildRoomMembersSet(roomId));
            await this.client.del(this.buildRoomMemberCountHash(roomId));
        }
        async publish(channel, payload) {
            await this.client.publish(channel, JSON.stringify(payload));
        }
        async subscribe(channel, callback) {
            await this.subscriber.subscribe(channel, (message) => {
                callback(message);
            });
        }
    };
    return RedisService = _classThis;
})();
exports.RedisService = RedisService;
