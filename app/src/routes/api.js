var express = require('express');
const UserController = require('../controller/userController');
const authenticateToken = require('../middleware/authenticateToken');
const producer = require('../controller/porducer');
const consumer = require('../controller/consumer');
var router = express.Router();

//Auth
// router.post('/login', AuthController.login);
// router.post('/refresh', authenticateToken, AuthController.refresh);

//User
// const userRouter = express.Router();
// userRouter.use(authenticateToken)
// router.use('/user', userRouter);
// userRouter.get('', UserController.getUsers);
// userRouter.post('/create', UserController.create);
// userRouter.post('/update/:id', UserController.update);
// userRouter.post('/profile', UserController.userProfile);
const kafkaRouter = express.Router();
router.use('/kafka', kafkaRouter);
kafkaRouter.post('/produce-message', producer.produceMessage);
kafkaRouter.post('/consume-messages', consumer.consumeMessages);
module.exports = router;