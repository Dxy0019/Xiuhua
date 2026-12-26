package com.entity;

import com.baomidou.mybatisplus.annotations.TableId;
import com.baomidou.mybatisplus.enums.IdType;
import com.baomidou.mybatisplus.annotations.TableName;
import java.io.Serializable;
import java.util.Date;
import org.springframework.format.annotation.DateTimeFormat;
import com.fasterxml.jackson.annotation.JsonFormat;

/**
 * 菜品类型
 * 数据库通用操作实体类（普通增删改查）
 */
@TableName("dish_categories")
public class CategoryEntity implements Serializable {
	private static final long serialVersionUID = 1L;

	/**
	 * 主键id
	 */
	@TableId(type = IdType.AUTO)
	private Long id;
	/**
	 * 菜品类型
	 */

	private String xiaochileixing;

    private String russianname;

    public String getRussianname() { return russianname; }

    public void setRussianname(String russianname) { this.russianname = russianname; }

	@JsonFormat(locale="zh", timezone="GMT+8", pattern="yyyy-MM-dd HH:mm:ss")
	@DateTimeFormat
	private Date addtime;

	public Date getAddtime() {
		return addtime;
	}
	public void setAddtime(Date addtime) {
		this.addtime = addtime;
	}

	public Long getId() {
		return id;
	}

	public void setId(Long id) {
		this.id = id;
	}
	/**
	 * 设置：菜品类型
	 */
	public void setXiaochileixing(String xiaochileixing) {
		this.xiaochileixing = xiaochileixing;
	}
	/**
	 * 获取：菜品类型
	 */
	public String getXiaochileixing() {
		return xiaochileixing;
	}

}
