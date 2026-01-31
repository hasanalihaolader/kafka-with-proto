const crypto = require('crypto');
const kafka = require("./kafkaClient");
const { User } = require("@hasanalihaolader/schema-registry/javascript/events/test/v1/user_pb.js");
const { Metadata, Timestamp } = require("@hasanalihaolader/schema-registry/javascript/common/v1/timestamp_pb.js");

const SERVICE_NAME = process.env.KAFKA_CLIENT_ID || 'my-app';

const producer = {
    connectProducer: async () => {
        const kafkaProducer = kafka.producer();
        await kafkaProducer.connect();
        return kafkaProducer;
    },

    disconnectProducer: async (kafkaProducer) => {
        await kafkaProducer.disconnect();
    },

    createMetadata: () => {
        const now = new Date();
        const timestamp = new Timestamp();
        timestamp.setSeconds(Math.floor(now.getTime() / 1000));
        timestamp.setNanos((now.getTime() % 1000) * 1000000);

        const metadata = new Metadata();
        metadata.setCorrelationId(crypto.randomUUID());
        metadata.setSourceService(SERVICE_NAME);
        metadata.setCreatedAt(timestamp);

        return metadata;
    },

    produceMessage: async (req, res, next) => {
        try {
            const topic = req.body.topic;
            const userId = req.body.message.userId;
            const email = req.body.message.email;
            const name = req.body.message.name;

            if (!topic || !userId || !email || !name) {
                return res.status(400).json({ error: 'topic userId email and name are required' });
            }
            const metadata = producer.createMetadata();

            const user = new User();
            user.setUserId(userId);
            user.setEmail(email);
            user.setName(name);
            user.setMetadata(metadata);

            const serialized = Buffer.from(user.serializeBinary());
            const kafkaProducer = await producer.connectProducer();
            await kafkaProducer.send({
                topic: topic,
                messages: [
                    { value: serialized },
                ],
            });
            await producer.disconnectProducer(kafkaProducer);
            res.status(200).json({
                status: 'Message produced successfully',
                metadata: metadata.toObject()
            });
        } catch (error) {
            console.error('Error producing message:', error);
            res.status(500).json({ error: 'Failed to produce message' });
        }
    }
};

module.exports = producer;
