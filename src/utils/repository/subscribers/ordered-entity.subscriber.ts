import { EntitySubscriberInterface, EventSubscriber } from 'typeorm';

/**
 * Reserved for ordered entity inserts. Kept as a typed no-op so TypeORM can
 * register the subscriber without relying on untyped event payloads.
 */
@EventSubscriber()
export class OrderedEntitySubscriber implements EntitySubscriberInterface {}
