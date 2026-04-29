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
exports.MessagesService = void 0;
const common_1 = require("@nestjs/common");
const schema_1 = require("../database/schema");
const drizzle_orm_1 = require("drizzle-orm");
const crypto_1 = require("crypto");
let MessagesService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var MessagesService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            MessagesService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        databaseService;
        redisService;
        constructor(databaseService, redisService) {
            this.databaseService = databaseService;
            this.redisService = redisService;
        }
        generateMessageId() {
            return `msg_${(0, crypto_1.randomBytes)(6).toString("hex")}`;
        }
        async getRoomMessages(roomId, limit = 50, before) {
            const room = await this.databaseService.db
                .select()
                .from(schema_1.rooms)
                .where((0, drizzle_orm_1.eq)(schema_1.rooms.id, roomId))
                .limit(1);
            if (room.length === 0) {
                throw new common_1.NotFoundException({
                    error: {
                        code: "ROOM_NOT_FOUND",
                        message: `Room with id ${roomId} does not exist`,
                    },
                });
            }
            const baseQuery = this.databaseService.db
                .select({
                id: schema_1.messages.id,
                roomId: schema_1.messages.roomId,
                username: schema_1.users.username,
                content: schema_1.messages.content,
                createdAt: schema_1.messages.createdAt,
            })
                .from(schema_1.messages)
                .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.users.id, schema_1.messages.userId));
            let query = baseQuery.where((0, drizzle_orm_1.eq)(schema_1.messages.roomId, roomId));
            if (before) {
                const cursor = await this.databaseService.db
                    .select()
                    .from(schema_1.messages)
                    .where((0, drizzle_orm_1.eq)(schema_1.messages.id, before))
                    .limit(1);
                if (cursor.length === 0) {
                    throw new common_1.NotFoundException({
                        error: {
                            code: "MESSAGE_NOT_FOUND",
                            message: `Message with id ${before} does not exist`,
                        },
                    });
                }
                query = query.where((0, drizzle_orm_1.lt)(schema_1.messages.createdAt, cursor[0].createdAt));
            }
            const rows = await query.orderBy((0, drizzle_orm_1.desc)(schema_1.messages.createdAt)).limit(limit + 1);
            const hasMore = rows.length > limit;
            const items = rows.slice(0, limit);
            const nextCursor = hasMore ? items[items.length - 1].id : null;
            return {
                messages: items.map((item) => ({
                    id: item.id,
                    roomId: item.roomId,
                    username: item.username,
                    content: item.content,
                    createdAt: item.createdAt.toISOString(),
                })),
                hasMore,
                nextCursor,
            };
        }
        async postMessage(roomId, content, user) {
            const room = await this.databaseService.db
                .select()
                .from(schema_1.rooms)
                .where((0, drizzle_orm_1.eq)(schema_1.rooms.id, roomId))
                .limit(1);
            if (room.length === 0) {
                throw new common_1.NotFoundException({
                    error: {
                        code: "ROOM_NOT_FOUND",
                        message: `Room with id ${roomId} does not exist`,
                    },
                });
            }
            const trimmedContent = content.trim();
            if (trimmedContent.length === 0 || trimmedContent.length > 1000) {
                throw new common_1.UnprocessableEntityException({
                    error: {
                        code: trimmedContent.length === 0
                            ? "VALIDATION_ERROR"
                            : "MESSAGE_TOO_LONG",
                        message: trimmedContent.length === 0
                            ? "Message content must not be empty"
                            : "Message content must not exceed 1000 characters",
                    },
                });
            }
            const messageId = this.generateMessageId();
            const createdAt = new Date();
            await this.databaseService.db.insert(schema_1.messages).values({
                id: messageId,
                roomId,
                userId: user.id,
                content: trimmedContent,
                createdAt,
            });
            const payload = {
                id: messageId,
                roomId,
                username: user.username,
                content: trimmedContent,
                createdAt: createdAt.toISOString(),
            };
            await this.redisService.publish("message:new", payload);
            return payload;
        }
    };
    return MessagesService = _classThis;
})();
exports.MessagesService = MessagesService;
