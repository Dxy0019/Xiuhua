package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.ChatDao;
import com.entity.ChatEntity;
import com.service.ChatService;
import org.springframework.stereotype.Service;
@Service("chatService")
public class ChatServiceImpl extends ServiceImpl<ChatDao, ChatEntity> implements ChatService {
}
