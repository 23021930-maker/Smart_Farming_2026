package com.example.demo.entity;

/** Rates at the start of a model step. The final state has moisture only. */
public record SimulationSample(String time, Double actualEt, Double et0, double thEquiv) {}
