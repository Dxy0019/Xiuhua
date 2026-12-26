package com.controller;

import java.util.Arrays;
import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.ChatEntity;
import com.service.ChatService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;

/**
 * 客服聊天表
 * 后端接口
 */
@RestController
@RequestMapping("/chat")
public class ChatController {
    @Autowired
    private ChatService chatService;

    /**
     * 后端列表
     */
    @RequestMapping({"/page", "/list"})
    public R page(@RequestParam Map<String, Object> params,ChatEntity chat,
        HttpServletRequest request){
        if(!"users".equals(request.getAttribute("tableName"))) {
            chat.setUserid((Long)request.getAttribute("userId"));
        }

        EntityWrapper<ChatEntity> ew = new EntityWrapper<ChatEntity>();
        PageUtils page = chatService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, chat), params), params));

        return R.ok().put("data", page);
    }

    /**
     * 后端详情
     */
    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R info(@PathVariable("id") Long id){
        ChatEntity chat = chatService.selectById(id);
        return R.ok().put("data", chat);
    }

    /**
     * 后端保存
     */
    @org.springframework.web.bind.annotation.PostMapping("/save")
    public R save(@RequestBody ChatEntity chat, HttpServletRequest request){
        chat.setId(null);

        if(StringUtils.isNotBlank(chat.getAsk())) {
            chatService.updateForSet("isreply=0", new EntityWrapper<ChatEntity>().eq("userid", request.getAttribute("userId")));
            chat.setUserid((Long)request.getAttribute("userId"));
            chat.setIsreply(1);
        }
        if(StringUtils.isNotBlank(chat.getReply())) {
            chatService.updateForSet("isreply=0", new EntityWrapper<ChatEntity>().eq("userid", chat.getUserid()));
            chat.setAdminid((Long)request.getAttribute("userId"));
        }

        chatService.insert(chat);
        return R.ok();
    }

    /**
     * 前端保存
     */
    @org.springframework.web.bind.annotation.PostMapping("/add")
    public R add(@RequestBody ChatEntity chat, HttpServletRequest request){
        chat.setUserid((Long)request.getAttribute("userId"));
        return save(chat, request);
    }

    /**
     * 修改
     */
    @org.springframework.web.bind.annotation.PostMapping("/update")
    public R update(@RequestBody ChatEntity chat, HttpServletRequest request){

        chatService.updateById(chat);
        return R.ok();
    }

    /**
     * 删除
     */
    @org.springframework.web.bind.annotation.PostMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        chatService.deleteBatchIds(Arrays.asList(ids));
        return R.ok();
    }

}
