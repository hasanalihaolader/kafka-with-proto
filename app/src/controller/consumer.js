const kafka = require("./kafkaClient");
const { User } = require("@hasanalihaolader/schema-registry/javascript/events/test/v1/user_pb.js");

const GROUP_ID = process.env.KAFKA_GROUP_ID || 'my-app-group';

const consumer = {
    startConsumer: async (topic, onMessage) => {
        const kafkaConsumer = kafka.consumer({ groupId: GROUP_ID });
        await kafkaConsumer.connect();
        await kafkaConsumer.subscribe({ topic, fromBeginning: false });

        await kafkaConsumer.run({
            eachMessage: async ({ topic, partition, message }) => {
                try {
                    const user = User.deserializeBinary(new Uint8Array(message.value));
                    const decoded = user.toObject();
                    console.log(`Received message from topic: ${topic}, partition: ${partition}`);
                    console.log('Decoded user:', decoded);

                    if (onMessage) {
                        await onMessage(decoded, { topic, partition, offset: message.offset });
                    }
                } catch (error) {
                    console.error('Error processing message:', error);
                }
            },
        });

        return kafkaConsumer;
    },

    consumeMessages: async (req, res, next) => {
        try {
            const { topic } = req.body;

            if (!topic) {
                return res.status(400).json({ error: 'topic is required' });
            }

            const messages = [];
            const kafkaConsumer = kafka.consumer({ groupId: GROUP_ID + '-http-' + Date.now() });
            await kafkaConsumer.connect();
            await kafkaConsumer.subscribe({ topic, fromBeginning: true });

            await new Promise((resolve, reject) => {
                const timeout = setTimeout(async () => {
                    await kafkaConsumer.disconnect();
                    resolve();
                }, 5000);

                kafkaConsumer.run({
                    eachMessage: async ({ topic, partition, message }) => {
                        try {
                            const user = User.deserializeBinary(new Uint8Array(message.value));
                            messages.push(user.toObject());
                        } catch (error) {
                            console.error('Error deserializing message:', error);
                        }
                    },
                }).catch(reject);
            });

            res.status(200).json({ messages, count: messages.length });
        } catch (error) {
            console.error('Error consuming messages:', error);
            res.status(500).json({ error: 'Failed to consume messages' });
        }
    }
};

module.exports = consumer;
