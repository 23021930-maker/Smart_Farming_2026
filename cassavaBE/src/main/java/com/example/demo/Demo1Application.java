package com.example.demo;
import com.example.demo.entity.Field;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.servlet.support.SpringBootServletInitializer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.io.IOException;

@SpringBootApplication
@EnableCaching
@EnableScheduling
public class Demo1Application extends SpringBootServletInitializer {

   @Override
   protected SpringApplicationBuilder configure(SpringApplicationBuilder application) {
       return application.sources(Demo1Application.class);
   }
    public static void main(String[] args) throws IOException {
        SpringApplication.run(Demo1Application.class, args);
    }
    // @Bean
    // public CommandLineRunner runFieldCalculationOnStartup() {
    //    return args -> {
    //         System.out.println("====== HỆ THỐNG ĐÃ KHỞI ĐỘNG XONG ======");
    //        System.out.println("====== BẮT ĐẦU CHẠY TÍNH TOÁN FIELD ======");

    //    try {
    //           // Khởi tạo đối tượng Field
    //           Field field = new Field("Khởi động tự động");
    //         // Đường dẫn tới file csv dữ liệu thời tiết (Sửa lại cho đúng thư mục của bạn)
    //           String csvPath = "Weather_Data_2025_2026_Converted.csv";

    //           // Gọi hàm load dữ liệu thời tiết từ CSV
    //           field.loadAllWeather(csvPath);

    //           // Chạy mô hình tính toán (sẽ tự động mô phỏng và xuất 3 file kết quả)
    //           field.runModel();

    //           System.out.println("====== TÍNH TOÁN VÀ XUẤT FILE HOÀN TẤT ======");

    //       } catch (Exception e) {
    //          System.err.println("Đã xảy ra lỗi khi chạy Field: " + e.getMessage());
    //           e.printStackTrace();
    //        }
    //    };
    // }
 }

